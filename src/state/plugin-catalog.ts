// The Rex plugins Settings ▸ Plugins offers: those from
// rexpluginmarketplace.com that use only what Nex's `rex` API has (see
// nex-native's plugins/rex.lua). The others need the `rex` command or
// Rex's server. `fields` are the options worth a form; their keys are the
// plugin's own `setup` options.

import { platform } from "nsh";

export interface PluginField {
  /** The option's name; for a secret, the Keychain service. */
  key: string;
  label: string;
  kind: "text" | "switch" | "secret";
  description?: string;
  placeholder?: string;
  /** The plugin does nothing without it. */
  required?: boolean;
  /** A switch's value when unset. */
  default?: boolean;
  /** Where to create the key. */
  url?: string;
}

export interface CatalogPlugin {
  id: string;
  name: string;
  description: string;
  /** `owner/repo` on GitHub. */
  repository: string;
  /** The plugin's Lua file, where the repository has no init.lua. */
  entry?: string;
  platforms: readonly string[];
  fields: readonly PluginField[];
}

const ISSUE_FIELDS: readonly PluginField[] = [
  { key: "dir", label: "Folder", kind: "text", description: "Where an issue's tab opens.", placeholder: "~/code/app" },
  { key: "command", label: "Command", kind: "text", description: "Run in the new tab. {id}, {title}, {branch} and {url} are the issue's.", placeholder: "git switch -c {branch}" },
  { key: "start", label: "Move to In Progress", kind: "switch", description: "When you pick an issue.", default: true },
];

const CATALOG: readonly CatalogPlugin[] = [
  {
    id: "diffdeck",
    name: "DiffDeck",
    description: "Shows the folder's uncommitted Git changes in a pane.",
    repository: "sab1tm/rex-diffdeck",
    platforms: ["macos", "linux"],
    fields: [],
  },
  {
    id: "linear",
    name: "Linear",
    description: "Starts one of your Linear issues in its own tab.",
    repository: "bedirhangull/rex-linear",
    platforms: ["macos"],
    fields: [
      { key: "linear-api-key", label: "API key", kind: "secret", description: "Kept in the macOS Keychain.", url: "https://linear.app/settings/account/security" },
      { key: "team", label: "Team", kind: "text", description: "Lists only this team's issues.", placeholder: "ENG" },
      ...ISSUE_FIELDS,
    ],
  },
  {
    id: "jira",
    name: "Jira",
    description: "Starts one of your Jira issues in its own tab.",
    repository: "herenereh/rex-jira",
    platforms: ["macos"],
    fields: [
      { key: "site", label: "Site", kind: "text", required: true, placeholder: "your-team.atlassian.net" },
      { key: "email", label: "Email", kind: "text", required: true, description: "Of the account the API token is for.", placeholder: "you@example.com" },
      { key: "jira-api-token", label: "API token", kind: "secret", description: "Kept in the macOS Keychain.", url: "https://id.atlassian.com/manage-profile/security/api-tokens" },
      { key: "project", label: "Project", kind: "text", description: "Lists only this project's issues.", placeholder: "ENG" },
      ...ISSUE_FIELDS,
    ],
  },
  {
    id: "homemade",
    name: "Homemade",
    description: "Opens your Homemade VMs over SSH. Needs the homemade command.",
    repository: "usehomemade/rex-homemade",
    entry: "homemade.lua",
    platforms: ["macos", "linux"],
    fields: [],
  },
];

export const catalog = CATALOG.filter((p) => p.platforms.includes(platform.os));

export const catalogPlugin = (id: string) => CATALOG.find((p) => p.id === id);
