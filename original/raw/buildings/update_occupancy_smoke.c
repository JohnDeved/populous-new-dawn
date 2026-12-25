#include "../original.h"

// 0040c4e0
/* Match the chimney smoke to empty, partly full or full */

void update_occupancy_smoke(T_building *building)

{
  sbyte sVar1;
  bool bVar2;
  char cVar3;
  T_object *poVar4;
  T_object *poVar5;
  byte unit_type;
  uint uVar6;
  uint uVar7;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  if (building->tribe != player_tribe) {
    return;
  }
  if ((unit_type_array_building[building->model].flags & 0x1000) == 0) {
    return;
  }
  bVar2 = false;
  uVar6 = (uint)unit_type_array_building[building->model].slots;
  uVar7 = (uint)building->inside;
  if (building->smoke == 0) goto LAB_0040c58b;
  poVar4 = object_by_id[building->smoke];
  poVar5 = (T_object *)0x0;
  if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
    poVar5 = poVar4;
  }
  if (poVar5 != (T_object *)0x0) {
    if (poVar5->model == 0x4a) {
      if (uVar6 != uVar7) goto LAB_0040c570;
    }
    else if (((poVar5->model != 0x4b) || ((int)uVar6 <= (int)uVar7)) || (uVar7 == 0)) {
LAB_0040c570:
      bVar2 = true;
    }
    if (!bVar2) goto LAB_0040c58b;
    delete_object(poVar5);
  }
  building->smoke = 0;
LAB_0040c58b:
  if ((building->smoke == 0) && (uVar7 != 0)) {
    unit_type = 0x4b;
    if ((int)uVar6 <= (int)uVar7) {
      unit_type = 0x4a;
    }
    cVar3 = secondary_pool_has_room(7,unit_type);
    if (cVar3 != '\0') {
      sVar1 = objs0_mem[(short)building->sprite].shapes
              [(short)((int)((int)(short)building->angle +
                            ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      frame_8.local_8.height = 0;
      frame_8.local_8.y = ((short)shapes[sVar1].inside_y + (ushort)shapes[sVar1].origin_y * -4) * 0x40 +
                  building->anchor_y;
      frame_8.local_8.x = ((short)shapes[sVar1].inside_x + (ushort)shapes[sVar1].origin_x * -4) * 0x40 +
                  building->anchor_x;
      poVar4 = create_secondary_object(7,unit_type,building->tribe,&frame_8.local_8);
      if (poVar4 != (T_object *)0x0) {
        building->smoke = poVar4->id;
      }
    }
  }
  return;
}
