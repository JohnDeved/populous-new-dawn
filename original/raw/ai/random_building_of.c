#include "../original.h"

// 004f6100
/* Random building of a tribe, never model 10 */

T_building * random_building_of(T_tribe *tribe)

{
  T_building *pbVar1;
  uint uVar2;
  T_building *pbVar3;

  pbVar3 = (T_building *)0x0;
  if (tribe->building_count != 0) {
    uVar2 = game_state.random * 0x24a1 + 0x24df;
    game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
    pbVar1 = tribe->buildings;
    for (uVar2 = game_state.random % tribe->building_count;
        (pbVar1 != (T_building *)0x0 && (uVar2 != 0xffffffff)); uVar2 = uVar2 - 1) {
      if (pbVar1->model != 10) {
        pbVar3 = pbVar1;
      }
      pbVar1 = (T_building *)pbVar1->next_in_list;
    }
  }
  return pbVar3;
}
