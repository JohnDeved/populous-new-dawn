#include "../original.h"

// 0050cf00
/* Circle 16 trailing sparks around a centre until time ends, then remove them all */

void step_spark_sphere(T_object *object)

{
  byte bVar1;
  short sVar2;
  T_object *poVar3;
  T_object *poVar4;
  uint uVar5;
  uint uVar6;
  int iVar7;
  int iVar8;
  T_object *local_10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  local_10 = object;
  if (object->substate == 0) {
    iVar8 = 0;
    uVar6 = 0x200;
    bVar1 = object->field_0x72;
    object->substate = 1;
    if (bVar1 != 0) {
      do {
        poVar3 = create_object(7,10,object->tribe,(T_position *)&object->x);
        if (poVar3 != (T_object *)0x0) {
          if ((poVar3->flags2 & 0x100000) == 0) {
            empty_unit_function(poVar3);
            poVar3->state = 0xb;
          }
          poVar3->turn_to_x = (ushort)uVar6;
          poVar3->turn_to_y = ((ushort)iVar8 & 1) * 0x5b;
          poVar3->heading = 0x9f;
          *(ushort *)&local_10->field_0x6e = poVar3->id;
          local_10 = poVar3;
        }
        iVar8 = iVar8 + 1;
        uVar6 = uVar6 + (int)(0x800 / (ulonglong)(longlong)(int)(uint)bVar1) & 0x7ff;
      } while (iVar8 < (int)(uint)(byte)object->field_0x72);
    }
  }
  poVar3 = object_by_id[*(ushort *)&object->field_0x6e];
  if (object_by_id[0] < poVar3) {
    do {
      poVar4 = create_object(7,3,object->tribe,(T_position *)&poVar3->x);
      if (poVar4 != (T_object *)0x0) {
        *(undefined2 *)&poVar4->field_0x6c = 5;
        poVar4->speed = 0x14;
      }
      frame_8.local_8.height = object->height;
      frame_8.local_8.x = object->x;
      frame_8.local_8.y = object->y;
      move_by_angle(&frame_8.local_8,poVar3->turn_to_x,*(short *)&object->field_0x74);
      iVar8 = *(short *)&object->field_0x76 * 10;
      iVar7 = *(short *)&poVar3->field_0x70 * 0x20;
      move_by_pitch_and_heading_split
                (&frame_8.local_8,poVar3->turn_to_x,poVar3->turn_to_y,
                 iVar7 + ((int)(iVar8 + (iVar8 >> 0x1f & 3U)) >> 2),
                 iVar7 + *(short *)&object->field_0x76);
      move_object(poVar3,&frame_8.local_8);
      poVar3->turn_to_x = poVar3->turn_to_x + 0x4f & 0x7ff;
      poVar3->turn_to_y = poVar3->heading + poVar3->turn_to_y & 0x7ff;
      if (poVar3->field_0x73 == '\0') {
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar6 = uVar5 >> 0xd;
        game_state.random = uVar6 | uVar5 * 0x80000;
        if ((uVar6 & 0xf) == 0) {
          poVar3->field_0x73 = 1;
        }
      }
      else {
        sVar2 = (short)(char)poVar3->field_0x73 + *(short *)&poVar3->field_0x70;
        *(short *)&poVar3->field_0x70 = sVar2;
        if ((char)poVar3->field_0x73 < '\x01') {
          if (sVar2 < 1) {
            poVar3->field_0x73 = 0;
          }
        }
        else if (1 < sVar2) {
          poVar3->field_0x73 = 0xff;
        }
      }
      poVar3 = object_by_id[*(ushort *)&poVar3->field_0x6e];
    } while (object_by_id[0] < poVar3);
  }
  if ((-1 < *(short *)&object->field_0x6c) &&
     (sVar2 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar2, sVar2 < 1))
  {
    poVar3 = object_by_id[*(ushort *)&object->field_0x6e];
    if (object_by_id[0] < poVar3) {
      do {
        remove_object(poVar3);
        poVar3 = object_by_id[*(ushort *)&poVar3->field_0x6e];
      } while (object_by_id[0] < poVar3);
    }
    remove_object(object);
  }
  return;
}
