#include "../original.h"

// 00431a80
/* Rebuild the two lists of T_message tabs, oldest first and youngest first */

void sort_messages(void)

{
  bool bVar1;
  T_message *pmVar2;
  T_message *pmVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  T_message *local_c;
  T_message *local_8;
  uint local_4;

  pmVar3 = messages;
  iVar4 = 0x20;
  oldest_message = (T_message *)0x0;
  do {
    pmVar3->older_first_next = (T_message *)0x0;
    pmVar3 = pmVar3 + 1;
    iVar4 = iVar4 + -1;
  } while (iVar4 != 0);
  local_4 = 1;
  local_8 = (T_message *)0x0;
  do {
    bVar1 = false;
    do {
      pmVar3 = messages;
      iVar6 = 0;
      iVar4 = -1;
      iVar5 = 0x20;
      do {
        if (((pmVar3->kind != 0) && (message_kinds[(char)pmVar3->kind].priority == local_4)) &&
           (pmVar3->older_first_next == (T_message *)0x0)) {
          iVar6 = iVar6 + 1;
          if (iVar4 < pmVar3->age) {
            iVar4 = pmVar3->age;
            local_c = pmVar3;
          }
        }
        pmVar3 = pmVar3 + 1;
        iVar5 = iVar5 + -1;
      } while (iVar5 != 0);
      pmVar3 = oldest_message;
      pmVar2 = local_8;
      if ((iVar6 != 0) && (pmVar3 = local_c, pmVar2 = local_c, local_8 != (T_message *)0x0)) {
        local_8->older_first_next = local_c;
        pmVar3 = oldest_message;
        pmVar2 = local_c;
      }
      local_8 = pmVar2;
      oldest_message = pmVar3;
      if (iVar6 < 2) {
        bVar1 = true;
      }
    } while (!bVar1);
    local_4 = local_4 + 1;
  } while ((int)local_4 < 2);
  pmVar3 = messages;
  iVar4 = 0x20;
  do {
    pmVar3->younger_first_next = (T_message *)0x0;
    pmVar3 = pmVar3 + 1;
    iVar4 = iVar4 + -1;
  } while (iVar4 != 0);
  youngest_message = (T_message *)0x0;
  for (pmVar3 = oldest_message; pmVar3 != (T_message *)0x0; pmVar3 = pmVar3->older_first_next) {
    pmVar3->younger_first_next = youngest_message;
    youngest_message = pmVar3;
  }
  return;
}
