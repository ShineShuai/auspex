// Messages for: profiles. Owner: shared. zh is typed against en: a missing key fails the build.
const en = {
  profilesTitle: 'Profiles',
  profileDefault: 'Profile',
  profileNew: 'New profile',
  profileRename: 'Rename',
  profileDuplicate: 'Duplicate',
  profileCopySuffix: '(copy)',
  profileDelete: 'Delete',
  profileUndo: 'Undo delete',
  profileDeleted: 'last profile',
  profileShared: 'Shared link',
  profileSaved: 'Changes save automatically in this browser.',
  profileSaveFailed: 'Not saved: browser storage is full or blocked.',
} as const;

const zh: Record<keyof typeof en, string> = {
  profilesTitle: '档案',
  profileDefault: '档案',
  profileNew: '新建档案',
  profileRename: '重命名',
  profileDuplicate: '复制',
  profileCopySuffix: '（副本）',
  profileDelete: '删除',
  profileUndo: '撤销删除',
  profileDeleted: '上一个档案',
  profileShared: '分享链接',
  profileSaved: '修改会自动保存在本浏览器。',
  profileSaveFailed: '未保存：浏览器存储已满或被禁用。',
};

export const profiles = { en, zh };
