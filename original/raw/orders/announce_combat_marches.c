#include "../original.h"

// 00520250
/* Play a voice when a marching attack group comes within 3 cells of its goal */

void announce_combat_marches(void)

{
  byte bVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  byte *pbVar5;
  byte *pbVar6;
  undefined4 uVar7;

  iVar4 = 0;
  if (0 < combat_march_count) {
    pbVar6 = combat_marches + 1;
    do {
      iVar2 = combat_march_count;
      if (*(uint *)(pbVar6 + 6) < 0x600) {
        bVar1 = pbVar6[-1];
        if (bVar1 == 1) {
          uVar7 = 0x2d;
        }
        else if (bVar1 == 2) {
          uVar7 = 0x2e;
        }
        else if (bVar1 == 3) {
          uVar7 = 0x2f;
        }
        else {
          uVar7 = 0x30;
        }
        play_sound(object_by_id[*(short *)pbVar6],uVar7,0);
        iVar2 = combat_march_count + -1;
        if (iVar4 < iVar2) {
          iVar3 = (combat_march_count - iVar4) + -1;
          pbVar5 = pbVar6 + -1;
          do {
            iVar3 = iVar3 + -1;
            *(undefined4 *)pbVar5 = *(undefined4 *)(pbVar5 + 0xb);
            *(undefined4 *)(pbVar5 + 4) = *(undefined4 *)(pbVar5 + 0xf);
            *(undefined2 *)(pbVar5 + 8) = *(undefined2 *)(pbVar5 + 0x13);
            pbVar5[10] = pbVar5[0x15];
            pbVar5 = pbVar5 + 0xb;
          } while (iVar3 != 0);
        }
      }
      combat_march_count = iVar2;
      pbVar6 = pbVar6 + 0xb;
      iVar4 = iVar4 + 1;
    } while (iVar4 < combat_march_count);
  }
  return;
}
