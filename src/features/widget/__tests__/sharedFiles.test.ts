import { beforeEach, describe, expect, it, jest } from '@jest/globals';

/**
 * File.copy() finishes later, not straight away. Without waiting for it, the
 * Today card was drawn before its pictures were there, and a failed copy went
 * unnoticed.
 */
const mockDisk = { files: new Set<string>(), fail: false };

jest.mock('expo-widgets', () => ({ widgetsDirectory: 'file:///shared' }));
jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ localUri: 'file:///app/a.png' }) } }));
jest.mock('@expo-google-fonts/inter/400Regular', () => ({ Inter_400Regular: 1 }));
jest.mock('@expo-google-fonts/inter/500Medium', () => ({ Inter_500Medium: 2 }));
jest.mock('@expo-google-fonts/inter/600SemiBold', () => ({ Inter_600SemiBold: 3 }));
jest.mock('@expo-google-fonts/inter/700Bold', () => ({ Inter_700Bold: 4 }));
jest.mock('expo-file-system', () => {
  class Directory {
    uri: string;
    exists = true;
    constructor(uri: string) {
      this.uri = uri;
    }
  }
  class File {
    uri: string;
    constructor(a: string | Directory, name = '') {
      this.uri = typeof a === 'string' ? a : a.uri + name;
    }
    get exists() {
      return mockDisk.files.has(this.uri);
    }
    async copy(to: File) {
      await new Promise((done) => setTimeout(done, 1));
      if (mockDisk.fail) throw new Error('disk full');
      mockDisk.files.add(to.uri);
    }
  }
  return { Directory, File };
});

declare const require: (id: string) => any;

/** A fresh copy of the module, as on a new app start. */
function load(id: string) {
  let m: any;
  jest.isolateModules(() => {
    m = require(id);
  });
  return m;
}

describe('files shared with the widgets', () => {
  beforeEach(() => {
    mockDisk.files.clear();
    mockDisk.fail = false;
  });

  it('has every Today card picture in place before the card is drawn', async () => {
    const dir = await load('../activityArt.ios').activityArtDir();
    expect(dir).toMatch(/^file:\/\/\/shared\/activity-v\d+\/$/);
    expect(mockDisk.files.size).toBe(12);
  });

  it('draws the card plain when a picture could not be copied, and tries again next time', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const art = load('../activityArt.ios');
    mockDisk.fail = true;
    expect(await art.activityArtDir()).toBe('');
    mockDisk.fail = false;
    expect(await art.activityArtDir()).not.toBe('');
    expect(mockDisk.files.size).toBe(12);
    warn.mockRestore();
  });

  it('has the font files in place before saying so', async () => {
    expect(await load('../widgetFonts.ios').ensureWidgetFonts()).toBe(true);
    expect(mockDisk.files.size).toBe(4);
  });
});
