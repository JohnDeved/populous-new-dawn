#include "../original.h"

// 00510d40
/* Create the insects of a swarm around it with random offsets */

void create_swarm_insects(T_object *object)

{
  undefined2 uVar1;
  undefined2 uVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  T_object *poVar6;
  short *psVar7;
  byte bVar8;
  int iVar9;
  int iVar10;
  short sVar11;
  T_object *local_30;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar10 = 0;
  local_30 = object;
  if (object->field_0x72 != '\0') {
    do {
      uVar1 = object->x;
      uVar2 = object->y;
      uVar4 = game_state.random * 0x24a1 + 0x24df;
      uVar3 = uVar4 >> 0xd;
      uVar5 = (uVar3 | uVar4 * 0x80000) * 0x24a1 + 0x24df;
      uVar4 = uVar5 >> 0xd;
      frame_8.local_8.y = uVar2 + (((ushort)uVar4 & 0x1ff) - 0x100);
      frame_8.local_8.x = uVar1 + (((ushort)uVar3 & 0x1ff) - 0x100);
      uVar4 = (uVar4 | uVar5 * 0x80000) * 0x24a1 + 0x24df;
      uVar3 = uVar4 >> 0xd;
      game_state.random = uVar3 | uVar4 * 0x80000;
      sVar11 = ((ushort)uVar3 & 0x7f) - 0x40;
      frame_8.local_8.height = object->height + sVar11;
      poVar6 = create_object(7,0x1b,object->tribe,&frame_8.local_8);
      if (poVar6 != (T_object *)0x0) {
        uVar4 = game_state.random * 0x24a1 + 0x24df;
        uVar3 = uVar4 >> 0xd;
        game_state.random = uVar3 | uVar4 * 0x80000;
        poVar6->push_x = (ushort)uVar3 & 0x7f;
        uVar4 = game_state.random * 0x24a1 + 0x24df;
        uVar3 = uVar4 >> 0xd;
        game_state.random = uVar3 | uVar4 * 0x80000;
        poVar6->push_height = (ushort)uVar3 & 0x7f;
        uVar4 = game_state.random * 0x24a1 + 0x24df;
        uVar3 = uVar4 >> 0xd;
        game_state.random = uVar3 | uVar4 * 0x80000;
        poVar6->push_y = (ushort)uVar3 & 0x7f;
        *(short *)&poVar6->field_0x72 = sVar11;
        poVar6->substate = 0;
        *(ushort *)&local_30->field_0x6e = poVar6->id;
        uVar4 = cosmetic_random * 0x24a1 + 0x24df;
        uVar3 = uVar4 >> 0xd;
        cosmetic_random = uVar3 | uVar4 * 0x80000;
        bVar8 = DAT_0089c6f5;
        if ((uVar3 & 0xf) == 0) {
          bVar8 = tribe_palette[poVar6->tribe][2];
        }
        poVar6->field_0x8a = bVar8;
        iVar9 = 5;
        psVar7 = (short *)&poVar6->field_0x76;
        do {
          uVar4 = game_state.random * 0x24a1 + 0x24df;
          uVar3 = uVar4 >> 0xd;
          game_state.random = uVar3 | uVar4 * 0x80000;
          *psVar7 = ((ushort)uVar3 & 0x1ff) - 0x100;
          uVar4 = game_state.random * 0x24a1 + 0x24df;
          uVar3 = uVar4 >> 0xd;
          game_state.random = uVar3 | uVar4 * 0x80000;
          iVar9 = iVar9 + -1;
          psVar7[1] = ((ushort)uVar3 & 0x1ff) - 0x100;
          psVar7 = psVar7 + 2;
          local_30 = poVar6;
        } while (iVar9 != 0);
      }
      iVar10 = iVar10 + 1;
    } while (iVar10 < (int)(uint)(byte)object->field_0x72);
  }
  *(undefined2 *)&local_30->field_0x6e = 0;
  object->substate = 1;
  return;
}
