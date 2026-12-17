// Settings ▸ Themes on an Omarchy desktop, for tests/omarchy-theme.test.tsx:
// the system theme set as nex-native reports Omarchy's Midnight, and the
// terminal theme in use shown beside the page.

import { mount, Scroll, Text, View } from "nsh";
import { activeTheme, omarchyTheme } from "../src/state/appearance";
import { omarchyThemeFrom } from "../src/state/omarchyTheme";
import { ThemesPage } from "../src/settings/ThemesPage";
import { MIDNIGHT } from "./fixtures/omarchy";

omarchyTheme.set(omarchyThemeFrom(MIDNIGHT));

mount(() => (
  <View class="flex-1 bg-settings-detail">
    <Text testID="active-theme">{`active ${activeTheme().id}`}</Text>
    <Scroll class="flex-1">
      <View class="px-5 pt-3 pb-8">
        <ThemesPage />
      </View>
    </Scroll>
  </View>
));
