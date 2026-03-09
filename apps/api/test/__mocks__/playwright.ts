/**
 * Jest mock for the `playwright` package.
 *
 * Provides mock Browser, BrowserContext, and Page objects with chainable methods.
 */

const createMockElementHandle = (data: Record<string, string | null> = {}) => ({
  textContent: jest.fn().mockResolvedValue(data.text ?? null),
  getAttribute: jest.fn().mockImplementation((attr: string) => Promise.resolve(data[attr] ?? null)),
  isVisible: jest.fn().mockResolvedValue(true),
  click: jest.fn().mockResolvedValue(undefined),
  $: jest.fn().mockResolvedValue(null),
});

const createMockPage = () => ({
  goto: jest.fn().mockResolvedValue(undefined),
  waitForLoadState: jest.fn().mockResolvedValue(undefined),
  evaluate: jest.fn().mockResolvedValue(undefined),
  $: jest.fn().mockResolvedValue(null),
  $$: jest.fn().mockResolvedValue([]),
  close: jest.fn().mockResolvedValue(undefined),
  scrollBy: jest.fn(),
});

const createMockBrowserContext = () => {
  const mockPage = createMockPage();
  return {
    newPage: jest.fn().mockResolvedValue(mockPage),
    addInitScript: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
    __mockPage: mockPage,
  };
};

const createMockBrowser = () => {
  const mockContext = createMockBrowserContext();
  return {
    newContext: jest.fn().mockResolvedValue(mockContext),
    isConnected: jest.fn().mockReturnValue(true),
    close: jest.fn().mockResolvedValue(undefined),
    __mockContext: mockContext,
  };
};

const mockBrowser = createMockBrowser();

const chromium = {
  launch: jest.fn().mockResolvedValue(mockBrowser),
};

module.exports = {
  chromium,
  createMockBrowser,
  createMockBrowserContext,
  createMockPage,
  createMockElementHandle,
};
