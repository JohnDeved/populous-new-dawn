#include "../original.h"

// 00511640
/* Firestorm: every 4th turn drop a fireball at a random place within 3 cells */

void step_firestorm(T_object *object)

{
  undefined2 uVar1;
  undefined2 uVar2;
  ushort uVar3;
  uint uVar4;
  T_object *poVar5;
  int iVar6;
  int iVar7;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  uVar3 = *(short *)&object->field_0x6c - 1;
  *(ushort *)&object->field_0x6c = uVar3;
  if (uVar3 == 0) {
    remove_object(object);
  }
  else {
    if (object->substate == 0) {
      object->substate = 1;
      return;
    }
    if (object->substate != 1) {
      return;
    }
    if ((uVar3 & 3) == 0) {
      iVar7 = 1;
      do {
        uVar1 = object->x;
        uVar2 = object->y;
        uVar4 = game_state.random * 0x24a1 + 0x24df;
        uVar4 = uVar4 >> 0xd | uVar4 * 0x80000;
        frame_8.local_8.x = uVar1 + (short)((ulonglong)uVar4 % 0xc00) + -0x600;
        uVar4 = uVar4 * 0x24a1 + 0x24df;
        game_state.random = uVar4 >> 0xd | uVar4 * 0x80000;
        frame_8.local_8.height = 0x4b0;
        frame_8.local_8.y = uVar2 + (short)((ulonglong)game_state.random % 0xc00) + -0x600;
        poVar5 = create_object(8,4,object->tribe,&frame_8.local_8);
        if (poVar5 != (T_object *)0x0) {
          poVar5->speed = 0xfa;
          *(uint *)&poVar5->field_0x70 = CONCAT22(frame_8.local_8.y,frame_8.local_8.x);
          *(short *)&poVar5->field_0x74 = frame_8.local_8.height;
          iVar6 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
          frame_8.local_8.height = (short)iVar6 + -0x14;
          *(uint *)&poVar5->field_0x76 = CONCAT22(frame_8.local_8.y,frame_8.local_8.x);
          *(short *)&poVar5->field_0x7a = frame_8.local_8.height;
          poVar5->field_0x7c = 7;
          poVar5->field_0x7d = 0x1c;
          poVar5->field_0x7e = 4;
          *(undefined2 *)&poVar5->field_0x80 = 0x50;
          *(undefined2 *)&poVar5->field_0x82 = 8;
          *(undefined2 *)&poVar5->field_0x84 = 0x20;
          *(undefined2 *)&poVar5->field_0x86 = 0;
          uVar3 = *(ushort *)&poVar5->field_0x6e & 0xfffe;
          *(ushort *)&poVar5->field_0x6e = uVar3;
          *(ushort *)&poVar5->field_0x6e = uVar3 | 2;
          play_sound(poVar5,0xb3,0);
        }
        iVar7 = iVar7 + -1;
      } while (iVar7 != 0);
      return;
    }
  }
  return;
}
