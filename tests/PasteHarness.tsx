// The app with no files on the clipboard (headless runs can't answer
// `Clipboard.readFiles`, which Paste asks first) and a server slow to move
// the focus, so a test can paste before it has.

import { Clipboard } from "nsh";
import { Nex } from "nex-native";
import "../App";

Clipboard.readFiles = async () => [];

const request = Nex.request;
Nex.request = async (r: any) => {
  if (typeof r === "object" && r && "FocusPane" in r) await new Promise((done) => setTimeout(done, 1500));
  return request(r);
};
