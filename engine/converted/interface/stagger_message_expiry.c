#include "../original.h"

// 00431040
/* Give all messages lives 3 turns apart in random order, the newest last */

void stagger_message_expiry(void)

{
  T_message *pmVar1;
  uint uVar2;
  int iVar3;
  uint uVar4;
  char cVar5;
  int iVar6;
  char *pcVar7;
  sbyte sStack_21;
  char local_20 [32];

  if (message_count != 0) {
    pcVar7 = local_20;
    for (iVar3 = 8; iVar3 != 0; iVar3 = iVar3 + -1) {
      pcVar7[0] = '\0';
      pcVar7[1] = '\0';
      pcVar7[2] = '\0';
      pcVar7[3] = '\0';
      pcVar7 = pcVar7 + 4;
    }
    iVar3 = (int)message_count;
    cVar5 = '\x01';
    local_20[iVar3 + -1] = message_count;
    uVar4 = iVar3 - 1;
    while (uVar4 != 0) {
      iVar6 = 0;
      uVar2 = cosmetic_random * 0x24a1 + 0x24df;
      cosmetic_random = uVar2 >> 0xd | uVar2 * 0x80000;
      uVar2 = cosmetic_random % uVar4;
      if (0 < message_count) {
        do {
          if (iVar3 <= (int)uVar2) {
            uVar2 = 0;
          }
          if (local_20[uVar2] == '\0') {
            uVar4 = uVar4 - 1;
            local_20[uVar2] = cVar5;
            break;
          }
          iVar6 = iVar6 + 1;
          uVar2 = uVar2 + 1;
        } while (iVar6 < iVar3);
      }
      cVar5 = cVar5 + '\x01';
    }
    iVar3 = 0;
    for (pmVar1 = oldest_message; pmVar1 != (T_message *)0x0; pmVar1 = pmVar1->older_first_next) {
      pmVar1->life = local_20[iVar3] * 3;
      iVar3 = iVar3 + 1;
    }
  }
  return;
}
