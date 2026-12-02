import { defineConfig } from "vitepress";
import { withMermaid } from "vitepress-plugin-mermaid";

export default withMermaid(defineConfig({
  title: "Harness Pilot",
  description: "Harness Pilot runs and verifies multi-stage AI development pipelines",
  srcDir: "docs",
  cleanUrls: true,

  head: [["link", { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }]],

  themeConfig: {
    nav: [
      { text: "Home", link: "/" },
      { text: "Getting Started", link: "/getting-started" },
      { text: "Configuration", link: "/configuration" },
      { text: "Workspace MCP", link: "/mcp-server" },
      { text: "Runtime", items: [
        { text: "User Guide", link: "/runtime-user" },
        { text: "Developer Reference", link: "/runtime-internals" },
        { text: "WebSocket Protocol", link: "/websocket-protocol" },
      ]},
      { text: "Contributing", items: [
        { text: "Development", link: "/development" },
        { text: "Adding an Adapter", link: "/contributing/adding-an-adapter" },
      ]},
    ],

    sidebar: [
      {
        text: "Introduction",
        items: [
          { text: "Overview", link: "/" },
        ],
      },
      {
        text: "User Guides",
        items: [
          { text: "Getting Started", link: "/getting-started" },
          { text: "Configuration Reference", link: "/configuration" },
          { text: "Pipeline Authoring Guide", link: "/pipeline-authoring" },
          { text: "Runtime and Daemon (User Guide)", link: "/runtime-user" },
          { text: "Authenticated Workspace MCP Server", link: "/mcp-server" },
          { text: "Updating Harness Pilot", link: "/updating" },
          { text: "Shell Completions", link: "/completions" },
          { text: "Troubleshooting", link: "/troubleshooting/index" },
          { text: "Testing", link: "/testing" },
        ],
      },
      {
        text: "Agent Guides",
        items: [
          { text: "Claude Code", link: "/agents/claude" },
          { text: "Cursor", link: "/agents/cursor" },
          { text: "OpenCode", link: "/agents/opencode" },
          { text: "Antigravity", link: "/agents/antigravity" },
          { text: "Codex", link: "/agents/codex" },
        ],
      },
      {
        text: "Developer Guides",
        items: [
          { text: "Runtime and Daemon (Developer Reference)", link: "/runtime-internals" },
          { text: "Native Session Verification Report", link: "/native-session-verification" },
          { text: "Testing Reference", link: "/testing-dev" },
          { text: "Updating (Developer Reference)", link: "/updating-dev" },
          { text: "Development", link: "/development" },
          { text: "Adding an Adapter", link: "/contributing/adding-an-adapter" },
          { text: "WebSocket Protocol", link: "/websocket-protocol" },
        ],
      },
    ],

    search: {
      provider: "local",
    },

    socialLinks: [
      { icon: "github", link: "https://github.com/crzidea/hpilot" },
    ],

    editLink: {
      pattern:
        "https://github.com/crzidea/hpilot/edit/main/docs/:path",
      text: "Edit this page on GitHub",
    },
  },
}));
