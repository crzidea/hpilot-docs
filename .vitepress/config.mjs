import { fileURLToPath } from "node:url";
import { defineConfig } from "vitepress";
import { withMermaid } from "vitepress-plugin-mermaid";

export default withMermaid(defineConfig({
  title: "Harness Pilot",
  description: "Run, configure, and troubleshoot development pipelines with your coding harness.",
  srcDir: "docs",
  cleanUrls: true,
  vite: {
    publicDir: fileURLToPath(new URL("../public", import.meta.url)),
  },

  themeConfig: {
    nav: [
      { text: "Get started", link: "/getting-started" },
      { text: "Write a pipeline", link: "/pipeline-authoring" },
      { text: "Run a pipeline", link: "/operations/run-a-pipeline" },
      { text: "Contribute", link: "/contributing/" },
    ],
    sidebar: [
      {
        text: "Get started",
        items: [
          { text: "Documentation home", link: "/" },
          { text: "Run your first pipeline", link: "/getting-started" },
          { text: "Configuration", link: "/configuration" },
          { text: "Update or migrate", link: "/updating" },
        ],
      },
      {
        text: "Write a pipeline",
        items: [
          { text: "Pipeline authoring guide", link: "/pipeline-authoring" },
          { text: "Stage settings", link: "/pipelines/stages" },
          { text: "Contracts and routing", link: "/pipelines/contracts" },
          { text: "Commands and hooks", link: "/pipelines/commands-and-hooks" },
          { text: "Harness and model overrides", link: "/pipelines/runtime-overrides" },
        ],
      },
      {
        text: "Run and inspect work",
        items: [
          { text: "Run a pipeline", link: "/operations/run-a-pipeline" },
          { text: "Use the workspace daemon", link: "/operations/daemon" },
          { text: "Submit a batch of plans", link: "/operations/batch-submission" },
          { text: "Read usage history", link: "/operations/usage" },
          { text: "Connect a workspace over MCP", link: "/operations/workspace-mcp" },
          { text: "Bash completion", link: "/operations/shell-completion" },
        ],
      },
      {
        text: "Coding harnesses",
        collapsed: true,
        items: [
          { text: "Claude Code", link: "/harnesses/claude" },
          { text: "Codex", link: "/harnesses/codex" },
          { text: "OpenCode", link: "/harnesses/opencode" },
          { text: "Cursor", link: "/harnesses/cursor" },
          { text: "Antigravity", link: "/harnesses/antigravity" },
          { text: "Try the mock harness", link: "/harnesses/mock" },
        ],
      },
      {
        text: "Troubleshooting",
        collapsed: true,
        items: [
          { text: "Find your symptom", link: "/troubleshooting/" },
          { text: "Installation and sign-in", link: "/troubleshooting/installation" },
          { text: "Pipeline failures", link: "/troubleshooting/execution" },
          { text: "Daemon and batch problems", link: "/troubleshooting/daemon" },
        ],
      },
      {
        text: "Contribute",
        collapsed: true,
        items: [
          { text: "Contributor guide", link: "/contributing/" },
          { text: "Architecture", link: "/contributing/architecture" },
          { text: "Pipeline runtime", link: "/contributing/runtime" },
          { text: "Add a harness adapter", link: "/contributing/adding-an-adapter" },
          { text: "Test Harness Pilot", link: "/contributing/testing" },
          { text: "Release the CLI", link: "/contributing/releases" },
          { text: "Daemon WebSocket protocol", link: "/contributing/websocket-protocol" },
          { text: "Workspace MCP protocol", link: "/contributing/mcp-protocol" },
          { text: "Native session verification", link: "/contributing/native-sessions" },
          { text: "OpenCode V2 verification", link: "/contributing/opencode-verification" },
        ],
      },
    ],
    search: { provider: "local" },
    socialLinks: [
      { icon: "github", link: "https://github.com/crzidea/hpilot" },
    ],
    editLink: {
      pattern: "https://github.com/crzidea/hpilot/edit/main/docs/:path",
      text: "Edit this page on GitHub",
    },
  },
}));
