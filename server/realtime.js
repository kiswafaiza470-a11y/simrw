import { WebSocketServer, WebSocket } from 'ws';
import { dbService } from './db';
import { computePublicStats } from './stats';
import { canAccessUserManagement, resolveRoleGroup } from '../src/types';
import { canReadRecord, CITIZEN_SCOPED_TABLES, getRecordOwnerId, isAdminRole, isStaffRole, isKetuaRtRole, normalizeRtCode } from './rbac';
import { supabaseMirror } from './services/supabaseMirror';
export function sanitizeUserForViewer(target, viewer) {
    if (!viewer) {
        return null;
    }
    const viewerGroup = resolveRoleGroup(viewer.role);
    if (viewer.id === target.id || canAccessUserManagement(viewer)) {
        return target;
    }
    if (viewerGroup === 'pengurus_rw') {
        // Ketua RT may only see user directory entries within their own assigned RT
        if (isKetuaRtRole(viewer.role)) {
            const viewerRt = normalizeRtCode(viewer.rtNumber);
            const targetRt = normalizeRtCode(target.rtNumber);
            if (viewerRt && viewerRt !== 'SEMUA RT' && targetRt !== viewerRt) {
                return null;
            }
        }
        return {
            id: target.id,
            name: target.name,
            role: target.role,
            roleTitle: target.roleTitle,
            rtNumber: target.rtNumber,
            avatarUrl: target.avatarUrl,
            status: target.status,
            createdAt: target.createdAt,
        };
    }
    // Regular warga should NOT see other users' personal data
    return null;
}
export function canReceiveNotification(notif, viewer) {
    if (!viewer || viewer.status === 'inactive')
        return false;
    const targetUserId = notif?.targetUserId;
    const targetRoles = Array.isArray(notif?.targetRoles) ? notif.targetRoles : undefined;
    const viewerRole = (viewer.role || '').toLowerCase().trim();
    const viewerGroup = resolveRoleGroup(viewer.role);
    const isPrivileged = viewerGroup === 'admin' || viewerGroup === 'pengurus_rw';
    if (targetRoles && targetRoles.length > 0) {
        if (targetRoles.includes('*'))
            return true;
        const lowerTargets = targetRoles.map((r) => r.toLowerCase().trim());
        if (lowerTargets.includes(viewerRole) || lowerTargets.includes(viewerGroup))
            return true;
    }
    if (targetUserId) {
        if (viewer.id === targetUserId)
            return true;
        return isPrivileged && !notif?.privateOnly;
    }
    if (targetRoles && targetRoles.length > 0) {
        return false;
    }
    return true;
}
class RealtimeBroker {
    wss = null;
    clients = new Map();
    heartbeatTimer = null;
    attach(server) {
        if (this.wss)
            return;
        this.wss = new WebSocketServer({ noServer: true });
        server.on('upgrade', (request, socket, head) => {
            try {
                const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
                if (url.pathname !== '/ws') {
                    return;
                }
                this.wss?.handleUpgrade(request, socket, head, (ws) => {
                    const token = url.searchParams.get('token') || '';
                    this.handleWsConnection(ws, token);
                });
            }
            catch (err) {
                console.error('[SIM-RW Server Realtime] WS upgrade error:', err);
                socket.destroy();
            }
        });
        this.heartbeatTimer = setInterval(() => {
            for (const [id, meta] of this.clients.entries()) {
                if (meta.transport === 'ws' && meta.ws) {
                    if (!meta.isAlive) {
                        this.clients.delete(id);
                        try {
                            meta.ws.terminate();
                        }
                        catch { }
                        continue;
                    }
                    meta.isAlive = false;
                    try {
                        meta.ws.ping();
                    }
                    catch {
                        this.clients.delete(id);
                    }
                }
                else if (meta.transport === 'sse' && meta.sseRes) {
                    try {
                        meta.sseRes.write(`: keepalive ${Date.now()}\n\n`);
                    }
                    catch {
                        this.clients.delete(id);
                    }
                }
            }
        }, 25000);
    }
    async handleWsConnection(ws, initialToken) {
        const clientId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const user = await this.resolveActiveUser(initialToken);
        const meta = {
            transport: 'ws',
            ws,
            clientId,
            user,
            isAlive: true,
        };
        this.clients.set(clientId, meta);
        console.info(`[SIM-RW Server Realtime] WS connected id=${clientId} user=${user?.email || 'anonymous'} total=${this.clients.size}`);
        ws.on('pong', () => {
            meta.isAlive = true;
        });
        ws.on('message', async (raw) => {
            meta.isAlive = true;
            try {
                const msg = JSON.parse(raw.toString());
                if (msg?.type === 'ping') {
                    this.sendToClient(meta, { type: 'pong', serverTime: new Date().toISOString() });
                }
                else if (msg?.type === 'auth') {
                    const nextUser = await this.resolveActiveUser(typeof msg.token === 'string' ? msg.token : '');
                    meta.user = nextUser;
                    console.info(`[SIM-RW Server Realtime] WS auth updated id=${clientId} user=${nextUser?.email || 'anonymous'}`);
                    this.sendToClient(meta, {
                        type: 'auth:ack',
                        authenticated: Boolean(nextUser),
                        userId: nextUser?.id || null,
                        role: nextUser?.role || null,
                        serverTime: new Date().toISOString(),
                    });
                }
            }
            catch { }
        });
        ws.on('close', () => {
            this.clients.delete(clientId);
        });
        ws.on('error', () => {
            this.clients.delete(clientId);
        });
        this.sendToClient(meta, {
            type: 'connected',
            clientId,
            transport: 'ws',
            authenticated: Boolean(user),
            userId: user?.id || null,
            role: user?.role || null,
            serverTime: new Date().toISOString(),
            stats: computePublicStats(),
        });
    }
    async addSseClient(req, res, token) {
        const clientId = `sse-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const user = await this.resolveActiveUser(token);
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders?.();
        const meta = {
            transport: 'sse',
            sseRes: res,
            clientId,
            user,
            isAlive: true,
        };
        this.clients.set(clientId, meta);
        console.info(`[SIM-RW Server Realtime] SSE connected id=${clientId} user=${user?.email || 'anonymous'} total=${this.clients.size}`);
        this.sendToClient(meta, {
            type: 'connected',
            clientId,
            transport: 'sse',
            authenticated: Boolean(user),
            userId: user?.id || null,
            role: user?.role || null,
            serverTime: new Date().toISOString(),
            stats: computePublicStats(),
        });
        req.on('close', () => {
            this.clients.delete(clientId);
        });
    }
    async resolveActiveUser(token) {
        if (!token)
            return null;
        if (supabaseMirror.isEnabled() && token.split('.').length === 3) {
            const verified = await supabaseMirror.verifyAccessToken(token);
            if (verified.ok && verified.authUser?.id) {
                const profile = await supabaseMirror.ensureProfileForAuthUser(verified.authUser);
                if (profile && profile.status !== 'inactive')
                    return profile;
            }
            return null;
        }
        const u = dbService.getUserByToken(token);
        if (!u || u.status === 'inactive')
            return null;
        return u;
    }
    sendToClient(meta, payload) {
        if (meta.transport === 'ws' && meta.ws) {
            if (meta.ws.readyState === WebSocket.OPEN) {
                try {
                    meta.ws.send(JSON.stringify(payload));
                }
                catch { }
            }
        }
        else if (meta.transport === 'sse' && meta.sseRes) {
            try {
                meta.sseRes.write(`data: ${JSON.stringify(payload)}\n\n`);
            }
            catch {
                this.clients.delete(meta.clientId);
            }
        }
    }
    broadcastPublicStats() {
        const stats = computePublicStats();
        const message = {
            type: 'stats:updated',
            data: stats,
            serverTime: stats.updatedAt,
        };
        for (const meta of this.clients.values()) {
            this.sendToClient(meta, message);
        }
    }
    broadcastDbChange(params) {
        const serverTime = new Date().toISOString();
        const payload = {
            type: 'db:change',
            table: params.table,
            action: params.action,
            record: params.record,
            id: params.id,
            ids: params.ids,
            actorId: params.actorId || null,
            serverTime,
        };
        const inferredOwnerId = params.ownerUserId || getRecordOwnerId(params.record);
        let sentCount = 0;
        for (const meta of this.clients.values()) {
            if (!meta.user || meta.user.status !== 'active')
                continue;
            let allowed = false;
            if (params.record) {
                allowed = canReadRecord(meta.user, params.table, params.record);
            }
            else if (isAdminRole(meta.user.role)) {
                allowed = true;
            }
            else if (isStaffRole(meta.user.role)) {
                if (isKetuaRtRole(meta.user.role) && params.rt) {
                    const userRt = normalizeRtCode(meta.user.rtNumber);
                    allowed = !userRt || userRt === 'SEMUA RT' || userRt === normalizeRtCode(params.rt);
                }
                else {
                    allowed = true;
                }
            }
            else if (params.table === 'pengumuman' || params.table === 'kegiatan' || params.table === 'aset') {
                allowed = true;
            }
            else if (CITIZEN_SCOPED_TABLES.has(params.table)) {
                allowed = Boolean(inferredOwnerId && inferredOwnerId === meta.user.id) || params.action === 'BATCH_DELETE';
            }
            if (allowed) {
                this.sendToClient(meta, payload);
                sentCount++;
            }
        }
        console.info(`[SIM-RW Server Realtime] Broadcast db:change table=${params.table} action=${params.action} delivered=${sentCount}`);
        this.broadcastPublicStats();
    }
    broadcastActivityLog(logEntry) {
        const serverTime = new Date().toISOString();
        const payload = {
            type: 'activity:new',
            data: logEntry,
            serverTime,
        };
        for (const meta of this.clients.values()) {
            if (meta.user && meta.user.status === 'active' && isAdminRole(meta.user.role)) {
                this.sendToClient(meta, payload);
            }
        }
    }
    broadcastSystemSettings(settings) {
        const serverTime = new Date().toISOString();
        const payload = {
            type: 'system_settings:updated',
            data: settings,
            serverTime,
        };
        for (const meta of this.clients.values()) {
            if (meta.user && meta.user.status === 'active') {
                this.sendToClient(meta, payload);
            }
        }
    }
    broadcastNotification(notif) {
        const serverTime = new Date().toISOString();
        let sentCount = 0;
        for (const meta of this.clients.values()) {
            if (canReceiveNotification(notif, meta.user)) {
                this.sendToClient(meta, {
                    type: 'notification:new',
                    data: notif,
                    serverTime,
                });
                sentCount++;
            }
        }
        console.info(`[SIM-RW Server Realtime] Broadcast notification id=${notif?.id} delivered=${sentCount}`);
    }
    broadcastNotificationRead(id) {
        const serverTime = new Date().toISOString();
        const payload = id
            ? { type: 'notification:read', id, serverTime }
            : { type: 'notification:read_all', serverTime };
        for (const meta of this.clients.values()) {
            if (meta.user && meta.user.status === 'active') {
                this.sendToClient(meta, payload);
            }
        }
    }
    broadcastLaporanConfig(config) {
        const serverTime = new Date().toISOString();
        const payload = {
            type: 'laporan_config:updated',
            data: config,
            serverTime,
        };
        for (const meta of this.clients.values()) {
            if (meta.user && meta.user.status === 'active') {
                this.sendToClient(meta, payload);
            }
        }
    }
    broadcastUserChange(action, targetUser) {
        const serverTime = new Date().toISOString();
        for (const meta of this.clients.values()) {
            if (!meta.user)
                continue;
            if (action === 'DELETE' || ('status' in targetUser && targetUser.status === 'inactive')) {
                if (meta.user.id === targetUser.id) {
                    this.sendToClient(meta, {
                        type: 'session:revoked',
                        reason: action === 'DELETE'
                            ? 'Akun Anda telah dihapus oleh Administrator.'
                            : 'Akun Anda telah dinonaktifkan oleh Administrator.',
                        serverTime,
                    });
                    meta.user = null;
                    continue;
                }
            }
            if (meta.user.status !== 'active')
                continue;
            if (action === 'DELETE') {
                this.sendToClient(meta, {
                    type: 'users:changed',
                    action: 'DELETE',
                    id: targetUser.id,
                    serverTime,
                });
            }
            else {
                const sanitized = sanitizeUserForViewer(targetUser, meta.user);
                if (sanitized) {
                    this.sendToClient(meta, {
                        type: 'users:changed',
                        action,
                        user: sanitized,
                        serverTime,
                    });
                }
            }
        }
        this.broadcastPublicStats();
    }
    getConnectedCount() {
        return this.clients.size;
    }
    shutdown() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        this.wss?.close();
        this.wss = null;
    }
}
export const realtimeBroker = new RealtimeBroker();
