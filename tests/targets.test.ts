import { describe, expect, it } from 'vitest';
import type { BzHomeEntry } from '../src/registry';
import {
  badgeOfTarget,
  colorOfTarget,
  descFromLink,
  entrySubText,
  extOf,
  iconOfTarget,
  inferTargetKind,
  isMachineLinkName,
  isSafeExternalUrl,
  isUrlText,
  linkInfoOf,
  nameFromLink,
  nameFromPath,
  targetOf,
} from '../src/targets';

const entry = (patch: Partial<BzHomeEntry>): BzHomeEntry => ({ id: 'e', name: 'e', ...patch });

describe('extOf / inferTargetKind', () => {
  it('取最后一段后缀，大小写不敏感', () => {
    expect(extOf('a/B.PNG')).toBe('png');
    expect(extOf('a/b.tar.gz')).toBe('gz');
    expect(extOf('a/b')).toBe('');
    expect(extOf('b')).toBe('');
  });

  it('按后缀分类型，未知一律 file', () => {
    expect(inferTargetKind('a.MD')).toBe('note');
    expect(inferTargetKind('a.markdown')).toBe('note');
    expect(inferTargetKind('a.jpeg')).toBe('image');
    expect(inferTargetKind('a.MOV')).toBe('video');
    expect(inferTargetKind('a.flac')).toBe('audio');
    expect(inferTargetKind('a.js')).toBe('script');
    expect(inferTargetKind('a.pdf')).toBe('file');
    expect(inferTargetKind('a')).toBe('file');
  });
});

describe('targetOf', () => {
  it('target 优先于 command', () => {
    const e = entry({ command: 'foo:open', target: { kind: 'note', path: 'a.md' } });
    expect(targetOf(e)).toEqual({ kind: 'note', path: 'a.md' });
  });

  it('只有 command 时合成 command 目标', () => {
    expect(targetOf(entry({ command: 'foo:open' }))).toEqual({ kind: 'command', command: 'foo:open' });
  });

  it('什么都没有返回 null', () => {
    expect(targetOf(entry({}))).toBeNull();
  });
});

describe('入口外观（图标 / 颜色 / 行尾灰字）', () => {
  it('自定义图标优先，box 视为未指定', () => {
    expect(iconOfTarget(entry({ icon: 'star' }))).toBe('star');
    expect(iconOfTarget(entry({ icon: 'box', target: { kind: 'image', path: 'a.png' } }))).toBe('image');
    expect(iconOfTarget(entry({ target: { kind: 'command', command: 'x' } }))).toBe('terminal');
    expect(iconOfTarget(entry({}))).toBe('box');
  });

  it('颜色：自定义 > 类型色 > 无', () => {
    expect(colorOfTarget(entry({ color: '#123456' }))).toBe('#123456');
    expect(colorOfTarget(entry({ target: { kind: 'note', path: 'a.md' } }))).toBe('#c08a3e');
    expect(colorOfTarget(entry({}))).toBeUndefined();
  });

  it('只有带 target 的入口才标类型', () => {
    expect(badgeOfTarget(entry({ target: { kind: 'note', path: 'a.md' } }))).toBe('笔记');
    expect(badgeOfTarget(entry({ command: 'foo:open' }))).toBe('');
    expect(badgeOfTarget(entry({}))).toBe('');
  });
});

describe('nameFromPath', () => {
  it('去扩展名取文件名', () => {
    expect(nameFromPath('a/b/笔记.md')).toBe('笔记');
    expect(nameFromPath('a/b/noext')).toBe('noext');
    expect(nameFromPath('a/b/多.段.名.md')).toBe('多.段.名');
  });

  it('点开头的隐藏文件不吃掉整名', () => {
    expect(nameFromPath('a/.env')).toBe('.env');
  });
});

describe('链接安全闸', () => {
  it('只放行 http(s) / obsidian / mailto', () => {
    expect(isSafeExternalUrl('https://x.com')).toBe(true);
    expect(isSafeExternalUrl('  HTTP://x.com  ')).toBe(true);
    expect(isSafeExternalUrl('obsidian://open?vault=V')).toBe(true);
    expect(isSafeExternalUrl('mailto:a@b.com')).toBe(true);
    expect(isSafeExternalUrl('file:///C:/x')).toBe(false);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('')).toBe(false);
  });

  it('isUrlText 认同一套协议', () => {
    expect(isUrlText(' https://x.com ')).toBe(true);
    expect(isUrlText('看板')).toBe(false);
    expect(isUrlText('')).toBe(false);
  });
});

describe('linkInfoOf', () => {
  it('拆 obsidian:// 的 action / vault / file（file 已解码）', () => {
    const info = linkInfoOf('obsidian://open?vault=V&file=%E7%AC%94%E8%AE%B0');
    expect(info).toEqual({ scheme: 'obsidian', action: 'open', vault: 'V', file: '笔记' });
  });

  it('http 用主机名当 action', () => {
    expect(linkInfoOf('https://www.example.com/p?q=1')).toEqual({
      scheme: 'https',
      action: 'www.example.com',
      vault: '',
      file: '',
    });
  });

  it('mailto 的收件人当 action', () => {
    expect(linkInfoOf('mailto:a@b.com')).toEqual({
      scheme: 'mailto',
      action: 'a@b.com',
      vault: '',
      file: '',
    });
  });

  it('不认识的协议与裸文本返回 null', () => {
    expect(linkInfoOf('ftp://x')).toBeNull();
    expect(linkInfoOf('file:///C:/x')).toBeNull();
    expect(linkInfoOf('javascript:alert(1)')).toBeNull();
    expect(linkInfoOf('notaurl')).toBeNull();
    expect(linkInfoOf('')).toBeNull();
  });
});

describe('nameFromLink / descFromLink', () => {
  it('obsidian 有 file 用文件名', () => {
    expect(nameFromLink('obsidian://open?vault=V&file=dir%2F%E4%B9%A6.pdf')).toBe('书');
    expect(descFromLink('obsidian://open?vault=V&file=dir%2F%E4%B9%A6.pdf')).toBe(
      '库内笔记 · dir/书.pdf',
    );
  });

  it('obsidian 无 file 按 action 给中文短名', () => {
    expect(nameFromLink('obsidian://open?vault=V')).toBe('打开笔记');
    expect(nameFromLink('obsidian://new?vault=V')).toBe('新建笔记');
    expect(descFromLink('obsidian://open?vault=V')).toBe('Obsidian · V');
    expect(nameFromLink('obsidian://no-such-action')).toBe('Obsidian 链接');
  });

  it('网页去 www 前缀当名字', () => {
    expect(nameFromLink('https://www.example.com/a')).toBe('example.com');
    expect(descFromLink('https://www.example.com/a')).toBe('网页 · example.com');
  });

  it('邮件链接有固定短名', () => {
    expect(nameFromLink('mailto:a@b.com')).toBe('邮件链接');
    expect(descFromLink('mailto:a@b.com')).toBe('邮件链接');
  });

  it('不认识就原样返回', () => {
    expect(descFromLink('ftp://x')).toBe('ftp://x');
    expect(nameFromLink('ftp://x')).toBe('');
  });
});

describe('entrySubText', () => {
  it('hideDesc 一律留空', () => {
    expect(entrySubText(entry({ hideDesc: true, desc: '看板', target: { kind: 'note', path: 'a.md' } }))).toBe('');
  });

  it('人写的说明优先', () => {
    expect(entrySubText(entry({ desc: '  看板  ' }))).toBe('看板');
  });

  it('自动写进去的整条 URL 换成可读描述', () => {
    const e = entry({
      desc: 'https://www.example.com/a',
      target: { kind: 'link', url: 'https://www.example.com/a' },
    });
    expect(entrySubText(e)).toBe('网页 · example.com');
  });

  it('没有说明时按目标回退：路径 > 命令 > 入口 id > 自身 id', () => {
    expect(entrySubText(entry({ target: { kind: 'note', path: 'a/b.md' } }))).toBe('a/b.md');
    expect(entrySubText(entry({ target: { kind: 'command', command: 'foo:open' } }))).toBe('foo:open');
    expect(entrySubText(entry({ target: { kind: 'entry', entryId: 'bz-diary-open' } }))).toBe(
      'bz-diary-open',
    );
    expect(entrySubText(entry({ id: 'only-id' }))).toBe('only-id');
  });
});

describe('isMachineLinkName（旧数据迁移）', () => {
  it('空名 / 整条 URL 同名 / host 同名都算机器名', () => {
    expect(isMachineLinkName('', 'https://x.com')).toBe(true);
    expect(isMachineLinkName('https://x.com', 'https://x.com')).toBe(true);
    expect(isMachineLinkName('www.example.com', 'https://www.example.com/a')).toBe(true);
    expect(isMachineLinkName('open', 'obsidian://open?vault=V')).toBe(true);
  });

  it('用户起过的名字不算', () => {
    expect(isMachineLinkName('看板', 'https://www.example.com')).toBe(false);
    expect(isMachineLinkName('我的日记', 'obsidian://open?vault=V')).toBe(false);
  });
});