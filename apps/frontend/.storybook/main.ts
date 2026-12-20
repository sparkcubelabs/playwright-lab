import type { StorybookConfig } from '@storybook/react-vite';

const config: StorybookConfig = {
  framework: '@storybook/react-vite',
  stories: ['../src/Workspace.stories.tsx'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  async viteFinal(config) {
    // Storybook only. The companion preview check enforces smaller per-file and total limits.
    config.build ??= {};
    config.build.chunkSizeWarningLimit = 1200;
    config.plugins ??= [];
    config.plugins.push({
      name: 'sparkcube-build-evidence',
      generateBundle() {
        const ids = [...this.getModuleIds()];
        const modules = [
          '/src/ui.tsx',
          '/src/Workspace.stories.tsx',
          '/@storybook/addon-docs/',
          '/@storybook/addon-a11y/',
        ];
        this.emitFile({
          type: 'asset',
          fileName: 'qualification.json',
          source: JSON.stringify(
            Object.fromEntries(modules.map((key) => [key, ids.some((id) => id.includes(key))])),
          ),
        });
      },
    });
    return config;
  },
};
export default config;
