export interface PresetAvatarItem {
  id: string;
  label: string;
  url: string;
}

export const PRESET_AVATARS: PresetAvatarItem[] = [
  {
    id: 'char-1',
    label: 'Karakter 1',
    url: '/assets/aistudio/download__6__0eb5f120.jpg',
  },
  {
    id: 'char-2',
    label: 'Karakter 2',
    url: '/assets/aistudio/download__5__44f4a5e6.jpg',
  },
  {
    id: 'char-3',
    label: 'Karakter 3',
    url: '/assets/aistudio/download__4__d6ff75ed.jpg',
  },
  {
    id: 'char-4',
    label: 'Karakter 4',
    url: '/assets/aistudio/download__3__c7ee13ee.jpg',
  },
  {
    id: 'char-5',
    label: 'Karakter 5',
    url: '/assets/aistudio/download__2__1eb56ad7.jpg',
  },
  {
    id: 'char-6',
    label: 'Karakter 6',
    url: '/assets/aistudio/download__1__c0a45e54.jpg',
  },
  {
    id: 'char-7',
    label: 'Karakter 7',
    url: '/assets/aistudio/cute_pfp_5c52118c.jpg',
  },
  {
    id: 'char-8',
    label: 'Karakter 8',
    url: '/assets/aistudio/download_05254c30.jpg',
  },
];

export function findPresetAvatar(url?: string): PresetAvatarItem | undefined {
  if (!url) return undefined;
  return PRESET_AVATARS.find((item) => item.url === url);
}
