#include "../original.h"

// 0050f270
/* Set up a tornado with its column of 16 parts */

void init_tornado(T_object *object)

{
  ushort uVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  uint uVar4;
  uint uVar5;
  T_object *poVar6;
  uint uVar7;
  int iVar8;
  T_object *poVar9;
  T_object *poVar10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x15;
    init_object_state(object);
  }
  object->field_0x7c = 0xff;
  object->field_0x7b = 0x96;
  *(undefined2 *)&object->field_0x72 = 200;
  uVar5 = game_state.random * 0x24a1 + 0x24df;
  uVar4 = uVar5 >> 0xd;
  game_state.random = uVar4 | uVar5 * 0x80000;
  *(ushort *)&object->field_0x76 = (ushort)uVar4 & 7;
  uVar5 = game_state.random * 0x24a1 + 0x24df;
  uVar4 = uVar5 >> 0xd;
  game_state.random = uVar4 | uVar5 * 0x80000;
  iVar8 = 0;
  object->substate = 0;
  object->speed = 0x78;
  object->motion_timer = 100;
  uVar1 = object->y;
  object->heading = (ushort)uVar4 & 0x7ff;
  uVar2 = object->x;
  uVar3 = object->y;
  object->goal_x = uVar2;
  object->goal_y = uVar3;
  uVar1 = CONCAT11((char)(uVar1 >> 8),(char)((ushort)uVar2 >> 8));
  frame_8.local_8.x = object->x;
  frame_8.local_8.y = object->y;
  *(undefined2 *)&object->field_0x74 = 0;
  frame_8.local_8.height = object->height + 0x5a0;
  poVar9 = (T_object *)0x0;
  do {
    uVar5 = game_state.random * 0x24a1 + 0x24df;
    uVar4 = uVar5 >> 0xd;
    uVar7 = (uVar4 | uVar5 * 0x80000) * 0x24a1 + 0x24df;
    uVar5 = uVar7 >> 0xd;
    game_state.random = uVar5 | uVar7 * 0x80000;
    frame_8.local_8.height = frame_8.local_8.height + -0x5a;
    frame_8.local_8.y = frame_8.local_8.y + (((ushort)uVar5 & 0x27) - 0x14);
    frame_8.local_8.x = frame_8.local_8.x + (((ushort)uVar4 & 0x27) - 0x14);
    poVar6 = create_object(7,0x29,object->tribe,&frame_8.local_8);
    poVar10 = poVar9;
    if (poVar6 != (T_object *)0x0) {
      *(undefined2 *)&poVar6->field_0x74 = 0;
      if (*(short *)&object->field_0x74 == 0) {
        *(ushort *)&object->field_0x74 = poVar6->id;
      }
      if ((terrain_categories
           [(&game_state.cells[0].category)[((uVar1 & 0xfe) * 2 | uVar1 & 0xfe00) * 4] & 0xf].kind &
          2) != 0) {
        poVar6->palette = 5;
      }
      *(short *)&poVar6->field_0x68 = (short)(0x200 / (longlong)(iVar8 + 1));
      poVar6->sprite = poVar6->sprite + ((short)frame_counter - (short)iVar8 & 0xfU);
      poVar10 = poVar6;
      if (poVar9 != (T_object *)0x0) {
        *(ushort *)&poVar9->field_0x74 = poVar6->id;
      }
    }
    iVar8 = iVar8 + 1;
    poVar9 = poVar10;
  } while (iVar8 < 0x10);
  return;
}
