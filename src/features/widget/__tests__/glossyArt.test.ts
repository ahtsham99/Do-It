import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { glossy } from '@/lib/glossyIcons';

import { glossyArtFiles } from '../glossyArt.ios';

const mockFiles = new Set<string>();
const mockCopied: string[] = [];
let mockBroken = false;

jest.mock('expo-widgets', () => ({ widgetsDirectory: 'file:///shared/ExpoWidgets' }));
jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ localUri: 'file:///app/picture.webp' }) } }));
jest.mock('expo-file-system', () => {
  class Directory {
    exists = true;
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
  }
  class File {
    uri: string;
    constructor(dir: string | { uri: string }, name?: string) {
      this.uri = typeof dir === 'string' ? dir : dir.uri + name;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    async copy(to: { uri: string }) {
      if (mockBroken) throw new Error('disk full');
      mockCopied.push(to.uri);
      mockFiles.add(to.uri);
    }
  }
  return { Directory, File };
});

const CAKE = 'file:///shared/ExpoWidgets/glossy-v1/1f382.webp';

describe('glossy pictures for the Countdown widget', () => {
  beforeEach(() => {
    mockFiles.clear();
    mockCopied.length = 0;
    mockBroken = false;
  });

  it('copies each glossy icon in use once, and nothing for other icons', async () => {
    const icons = [glossy('🎂'), '🎂', 'airplane-outline', glossy('🎂')];
    expect(await glossyArtFiles(icons)).toEqual({ [glossy('🎂')]: CAKE });
    expect(await glossyArtFiles(icons)).toEqual({ [glossy('🎂')]: CAKE });
    expect(mockCopied).toEqual([CAKE]);
  });

  it('uses only letters, digits and dashes in the name, whatever the emoji', async () => {
    const files = Object.values(await glossyArtFiles([glossy('🧑‍🚀'), glossy('❤️')]));
    expect(files.map((f) => f.split('/').pop())).toEqual(['1f9d1-200d-1f680.webp', '2764-fe0f.webp']);
  });

  it('leaves out a picture that is missing or cannot be copied', async () => {
    expect(await glossyArtFiles([glossy('🫥')])).toEqual({});
    mockBroken = true;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await glossyArtFiles([glossy('🎂')])).toEqual({});
    warn.mockRestore();
  });
});
