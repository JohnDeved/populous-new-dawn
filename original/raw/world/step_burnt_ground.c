#include "../original.h"

// 00450a70
/* Every 16 turns: age burnt ground, fade it after 6000 turns */

void step_burnt_ground(void)

{
  bool bVar1;
  char cVar2;
  ushort uVar3;
  int iVar4;
  T_burnt_ground *pbVar5;
  int iVar6;

  if ((((byte)game_state.turn & 0xf) == 0) && (game_state.burnt_ground_count != 0)) {
    iVar6 = 0;
    pbVar5 = game_state.burnt_ground;
    iVar4 = (int)(short)game_state.burnt_ground_count;
    bVar1 = false;
    if (0 < iVar4) {
      do {
        if (pbVar5->kind != 0) {
          iVar6 = iVar6 + 1;
          uVar3 = pbVar5->age + 0x10;
          pbVar5->age = uVar3;
          if (pbVar5->phase == 1) {
            if (dme_restore_time <= (int)(uint)uVar3) {
              pbVar5->phase = 2;
            }
          }
          else if ((pbVar5->phase == 2) && (cVar2 = fade_burnt_ground(pbVar5,2), cVar2 != '\0')) {
            pbVar5->phase = 3;
            bVar1 = true;
          }
        }
        pbVar5 = pbVar5 + 1;
      } while (iVar6 < iVar4);
    }
    if (bVar1) {
      iVar4 = 0x969e9f;
      iVar6 = 100;
      do {
        if ((*(char *)(iVar4 + 2) != '\0') && (*(char *)(iVar4 + 3) == '\x03')) {
          *(undefined1 *)(iVar4 + 2) = 0;
          *(undefined1 *)(iVar4 + 3) = 0;
          game_state.burnt_ground_count = game_state.burnt_ground_count - 1;
        }
        iVar4 = iVar4 + 8;
        iVar6 = iVar6 + -1;
      } while (iVar6 != 0);
    }
  }
  return;
}
