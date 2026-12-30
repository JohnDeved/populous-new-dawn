#include "../original.h"

// 00513f10
/* Land-shaping tool: trees */

void plant_trees(T_object *param_1)

{
  uint uVar1;
  char cVar2;
  uint uVar3;
  T_object *poVar4;
  int iVar5;
  int iVar6;
  struct __attribute__((packed)) { undefined4 local_10; uint local_c; T_position local_8; char tail[2]; } frame_10;

  cVar2 = terrain_supports_person(&param_1->x);
  if (cVar2 == '\0') {
    uVar3 = game_state.random * 0x24a1 + 0x24df;
    uVar1 = uVar3 >> 0xd;
    game_state.random = uVar1 | uVar3 * 0x80000;
    frame_10.local_8.x = param_1->x;
    frame_10.local_8.y = param_1->y;
    frame_10.local_8.height = 0;
    poVar4 = create_object(5,((byte)uVar1 & 5) + 1,param_1->tribe,&frame_10.local_8);
    if (poVar4 != (T_object *)0x0) {
      iVar6 = calc_point_height(poVar4->x,poVar4->y);
      poVar4->height = (short)iVar6;
      poVar4->flags4 = poVar4->flags4 & 0xfffffbff;
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      uVar1 = uVar3 >> 0xd;
      game_state.random = uVar1 | uVar3 * 0x80000;
      poVar4->angle = (ushort)uVar1 & 0x7ff;
    }
  }
  else {
    iVar6 = 0;
    if (0 < lsme_trees_per_shot) {
      do {
        PART(frame_10.local_10,0,2) = param_1->x;
        PART(frame_10.local_10,2,2) = param_1->y;
        cVar2 = find_replant_site((ushort *)&frame_10.local_10);
        if (cVar2 == '\0') break;
        uVar3 = game_state.random * 0x24a1 + 0x24df;
        uVar1 = uVar3 >> 0xd;
        game_state.random = uVar1 | uVar3 * 0x80000;
        frame_10.local_8.y = PART(frame_10.local_10,2,2);
        frame_10.local_8.x = (ushort)frame_10.local_10;
        frame_10.local_8.height = 0;
        frame_10.local_c = game_state.random;
        poVar4 = create_object(5,((byte)uVar1 & 5) + 1,param_1->tribe,&frame_10.local_8);
        if (poVar4 != (T_object *)0x0) {
          iVar5 = calc_point_height(poVar4->x,poVar4->y);
          poVar4->height = (short)iVar5;
          poVar4->flags4 = poVar4->flags4 & 0xfffffbff;
          uVar3 = game_state.random * 0x24a1 + 0x24df;
          uVar1 = uVar3 >> 0xd;
          game_state.random = uVar1 | uVar3 * 0x80000;
          poVar4->angle = (ushort)uVar1 & 0x7ff;
        }
        iVar6 = iVar6 + 1;
      } while (iVar6 < lsme_trees_per_shot);
    }
  }
  remove_object(param_1);
  return;
}
