#include "panels.h"

// 0044b890
/* Close the panel of the open tab */
void close_open_tab(void)
{
  // It looks in panel 2, but the tabs are in panel 1. So as a rule nothing happens here, and
  // press_button closes the old tab
  EACH_BUTTON (button, &panels[buttons[panels[2].first_button].panel])
    if (button->toggled && button->kind == BUTTON_TAB) {
      button->toggled = 0;
      if (button->opens_panel) close_panel(button->opens_panel);
      return;
    }
}
