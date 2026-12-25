#include "../original.h"

// 00492d20
/* Command 1143: open one tab (0 Buildings, 1 Spells, 2 Followers) and disable the other two */

void script_open_tab(int param_1)

{
  T_button **ppbVar1;

  if (param_1 == 0) {
    ppbVar1 = (T_button **)((int)&buttons + DAT_006842d8 * 0x71);
    if (ppbVar1 != &buttons) {
      do {
        if (*ppbVar1 == (T_button *)0x26) {
          ppbVar1[2] = (T_button *)0x0;
        }
        if (*ppbVar1 == (T_button *)0x27) {
          ppbVar1[2] = (T_button *)0x1;
        }
        if (*ppbVar1 == (T_button *)0x28) {
          ppbVar1[2] = (T_button *)0x0;
        }
        ppbVar1 = (T_button **)((int)&buttons + *(short *)((int)ppbVar1 + 0x6d) * 0x71);
      } while (ppbVar1 != &buttons);
    }
    show_buildings_tab();
    return;
  }
  if (param_1 == 1) {
    ppbVar1 = (T_button **)((int)&buttons + DAT_006842d8 * 0x71);
    if (ppbVar1 != &buttons) {
      do {
        if (*ppbVar1 == (T_button *)0x26) {
          ppbVar1[2] = (T_button *)0x1;
        }
        if (*ppbVar1 == (T_button *)0x27) {
          ppbVar1[2] = (T_button *)0x0;
        }
        if (*ppbVar1 == (T_button *)0x28) {
          ppbVar1[2] = (T_button *)0x0;
        }
        ppbVar1 = (T_button **)((int)&buttons + *(short *)((int)ppbVar1 + 0x6d) * 0x71);
      } while (ppbVar1 != &buttons);
    }
    show_spells_tab();
    return;
  }
  if (param_1 == 2) {
    ppbVar1 = (T_button **)((int)&buttons + DAT_006842d8 * 0x71);
    if (ppbVar1 != &buttons) {
      do {
        if (*ppbVar1 == (T_button *)0x26) {
          ppbVar1[2] = (T_button *)0x0;
        }
        if (*ppbVar1 == (T_button *)0x27) {
          ppbVar1[2] = (T_button *)0x0;
        }
        if (*ppbVar1 == (T_button *)0x28) {
          ppbVar1[2] = (T_button *)0x1;
        }
        ppbVar1 = (T_button **)((int)&buttons + *(short *)((int)ppbVar1 + 0x6d) * 0x71);
      } while (ppbVar1 != &buttons);
    }
    show_followers_tab();
    return;
  }
  return;
}
