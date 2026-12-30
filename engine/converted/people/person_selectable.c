#include "../original.h"

// 004e3430
/* Test whether a person can be selected (not flags4 0x80; ghosts only if the second argument is
   set) */

undefined1 person_selectable(int param_1,char param_2)

{
  undefined1 uVar1;

  uVar1 = 0;
  if (((*(uint *)(param_1 + 0x10) & 0x80) == 0) &&
     (((*(uint *)(param_1 + 0x10) & 0x800) == 0 || (param_2 != '\0')))) {
    uVar1 = 1;
  }
  return uVar1;
}
