#include "../original.h"

// 004509d0
/* Remember burnt ground; when all 100 places are used the oldest is wiped */

void add_burnt_ground(byte param_1,ushort param_2,byte param_3,byte param_4)

{
  bool bVar1;
  int iVar2;
  T_burnt_ground *pbVar3;
  ushort uVar4;
  T_burnt_ground *local_4;

  iVar2 = 0;
  bVar1 = false;
  pbVar3 = game_state.burnt_ground;
  do {
    if (pbVar3->kind == 0) {
      bVar1 = true;
      local_4 = pbVar3;
      break;
    }
    iVar2 = iVar2 + 1;
    pbVar3 = pbVar3 + 1;
  } while (iVar2 < 100);
  if (!bVar1) {
    uVar4 = 0;
    pbVar3 = game_state.burnt_ground;
    iVar2 = 100;
    do {
      if (uVar4 <= pbVar3->age) {
        local_4 = pbVar3;
        uVar4 = pbVar3->age;
      }
      pbVar3 = pbVar3 + 1;
      iVar2 = iVar2 + -1;
    } while (iVar2 != 0);
    fade_burnt_ground(local_4,1);
    local_4->kind = 0;
    local_4->phase = 0;
    game_state.burnt_ground_count = game_state.burnt_ground_count - 1;
  }
  local_4->kind = param_1;
  local_4->cell = param_2;
  local_4->shape = param_3;
  local_4->height = param_4;
  local_4->age = 0;
  local_4->phase = 1;
  game_state.burnt_ground_count = game_state.burnt_ground_count + 1;
  return;
}
