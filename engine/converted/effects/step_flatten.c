#include "../original.h"

// 00512700
/* Move the ground toward the centre height in a growing circle */

void step_flatten(T_object *object)

{
  T_object *poVar1;
  int iVar2;
  T_object *poVar3;
  int iVar4;
  int *piVar5;
  short *psVar6;
  ushort uVar7;
  short sVar8;
  uint uVar9;
  T_object *local_334;
  struct __attribute__((packed)) { T_position local_330; char gap_328[2]; undefined8 local_328; int local_320; ushort local_31c[398]; } frame_330;

  local_334 = object;
  iVar4 = 0;
  list_cells_around(&object->x,&frame_330.local_320,(int)&frame_330.local_328 + 4);
  if (object->substate == 0) {
    *(undefined2 *)&object->field_0x72 = 0x17c;
    object->substate = 1;
    uVar7 = 0;
    frame_330.local_330.x = object->x;
    frame_330.local_330.y = object->y;
    frame_330.local_330.height = object->height + 200;
    do {
      poVar1 = create_object(7,0x3c,object->tribe,(T_position *)&object->x);
      if (poVar1 != (T_object *)0x0) {
        if ((poVar1->flags2 & 0x100000) == 0) {
          empty_unit_function(poVar1);
          poVar1->state = 0xb;
        }
        if (iVar4 % 5 == 0) {
          add_terrain_light(poVar1,1,1,0);
        }
        poVar1->turn_to_x = uVar7;
        *(ushort *)&local_334->field_0x6e = poVar1->id;
        local_334 = poVar1;
      }
      iVar4 = iVar4 + 1;
      uVar7 = uVar7 + 0x40 & 0x7ff;
    } while (iVar4 < 0x20);
  }
  sVar8 = *(short *)&object->field_0x72;
  iVar4 = 0;
  if (0 < PART(frame_330.local_328,4,4)) {
    piVar5 = &frame_330.local_320;
    do {
      uVar7 = *(ushort *)(piVar5 + 1);
      frame_330.local_330.height = 0;
      PART(frame_330.local_328,0,2) = (uVar7 & 0xfe) << 8;
      PART(frame_330.local_328,2,2) = uVar7 & 0xfe00;
      PART(frame_330.local_330,0,4) = CONCAT22(uVar7,(ushort)frame_330.local_328) & 0xfe00ffff;
      iVar2 = calc_squared_distance_toroidal((T_position *)&object->x,(T_position *)&frame_330.local_328);
      if (iVar2 <= (int)sVar8 * (int)sVar8) {
        iVar2 = (int)*(short *)(*piVar5 + 4);
        psVar6 = (short *)(*piVar5 + 4);
        if (iVar2 != *(int *)&object->field_0x76) {
          *psVar6 = *psVar6 + (short)((*(int *)&object->field_0x76 - iVar2) /
                                     (int)*(short *)&object->field_0x6c);
          if (*(short *)(*piVar5 + 4) < 0) {
            *(short *)(*piVar5 + 4) = 0;
          }
          if (0x400 < *(short *)(*piVar5 + 4)) {
            *(short *)(*piVar5 + 4) = 0x400;
          }
        }
      }
      piVar5 = piVar5 + 2;
      iVar4 = iVar4 + 1;
    } while (iVar4 < PART(frame_330.local_328,4,4));
  }
  uVar9 = CONCAT22((short)((uint)iVar4 >> 0x10),
                   CONCAT11((char)(object->y >> 8),(char)(object->x >> 8))) & 0xfffffefe;
  queue_terrain_update(uVar9,6,1);
  notify_terrain_objects(1,uVar9,6,0xffffffff);
  poVar1 = object_by_id[*(ushort *)&object->field_0x6e];
  if (object_by_id[0] < poVar1) {
    do {
      poVar3 = create_object(7,0x3d,object->tribe,(T_position *)&poVar1->x);
      if (poVar3 != (T_object *)0x0) {
        poVar3->speed = 0x30;
        poVar3->turn_to_x = poVar1->turn_to_x;
      }
      frame_330.local_330.x = object->x;
      frame_330.local_330.y = object->y;
      frame_330.local_330.height = object->height;
      move_by_angle(&frame_330.local_330,poVar1->turn_to_x,*(short *)&object->field_0x74);
      move_object(poVar1,&frame_330.local_330);
      poVar1->turn_to_x = poVar1->turn_to_x + 0x5b & 0x7ff;
      poVar1->turn_to_y = poVar1->turn_to_y + 0xd8 & 0x7ff;
      poVar1 = object_by_id[*(ushort *)&poVar1->field_0x6e];
    } while (object_by_id[0] < poVar1);
  }
  iVar4 = *(int *)&object->field_0x7a / (int)*(short *)&object->field_0x6c;
  sVar8 = (short)iVar4;
  *(short *)&object->field_0x72 = *(short *)&object->field_0x72 + sVar8;
  *(short *)&object->field_0x74 = *(short *)&object->field_0x74 + sVar8;
  *(int *)&object->field_0x7a = *(int *)&object->field_0x7a - iVar4;
  sVar8 = *(short *)&object->field_0x6c + -1;
  *(short *)&object->field_0x6c = sVar8;
  if (sVar8 == 0) {
    poVar1 = object_by_id[*(ushort *)&object->field_0x6e];
    if (object_by_id[0] < poVar1) {
      do {
        remove_object(poVar1);
        poVar1 = object_by_id[*(ushort *)&poVar1->field_0x6e];
      } while (object_by_id[0] < poVar1);
    }
    *(undefined2 *)&object->field_0x6e = 0;
    remove_object(object);
  }
  return;
}
