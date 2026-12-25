#include "../original.h"

// 00494930
/* Turn wood search pointers into numbers for saving, or back */

void convert_timber_links(char param_1)

{
  int iVar1;
  int iVar2;

  if (param_1 == '\0') {
    iVar2 = 0x93b2e0;
    iVar1 = 0x1e00;
    do {
      if (*(int *)(iVar2 + 6) != 0) {
        *(int *)(iVar2 + 6) = *(int *)(iVar2 + 6) * 0xe + 0x93b2d2;
      }
      if (*(int *)(iVar2 + 10) != 0) {
        *(int *)(iVar2 + 10) = *(int *)(iVar2 + 10) * 0xe + 0x93b2d2;
      }
      iVar2 = iVar2 + 0xe;
      iVar1 = iVar1 + -1;
    } while (iVar1 != 0);
    iVar2 = 0x93a7a0;
    iVar1 = 0x78;
    do {
      if (*(int *)(iVar2 + 0x14) != 0) {
        *(int *)(iVar2 + 0x14) = *(int *)(iVar2 + 0x14) * 0xe + 0x93b2d2;
      }
      iVar2 = iVar2 + 0x18;
      iVar1 = iVar1 + -1;
    } while (iVar1 != 0);
    return;
  }
  if (param_1 != '\x01') {
    return;
  }
  iVar2 = 0x93b2e0;
  iVar1 = 0x1e00;
  do {
    if (*(int *)(iVar2 + 6) != 0) {
      *(int *)(iVar2 + 6) = (*(int *)(iVar2 + 6) + -0x93b2e0) / 0xe + 1;
    }
    if (*(int *)(iVar2 + 10) != 0) {
      *(int *)(iVar2 + 10) = (*(int *)(iVar2 + 10) + -0x93b2e0) / 0xe + 1;
    }
    iVar2 = iVar2 + 0xe;
    iVar1 = iVar1 + -1;
  } while (iVar1 != 0);
  iVar2 = 0x93a7a0;
  iVar1 = 0x78;
  do {
    if (*(int *)(iVar2 + 0x14) != 0) {
      *(int *)(iVar2 + 0x14) = (*(int *)(iVar2 + 0x14) + -0x93b2e0) / 0xe + 1;
    }
    iVar2 = iVar2 + 0x18;
    iVar1 = iVar1 + -1;
  } while (iVar1 != 0);
  return;
}
