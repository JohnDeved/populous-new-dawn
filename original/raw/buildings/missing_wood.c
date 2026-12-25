#include "../original.h"

// 0040b4f0
/* Wood still missing for a plan, hut upgrade or vehicle, minus what lies at the door */

int missing_wood(T_building *building,uint *param_2,int *param_3,int *param_4,byte *param_5)

{
  byte bVar1;
  sbyte sVar2;
  T_object *poVar3;
  int iVar4;
  int iVar5;
  byte bVar6;
  T_object *poVar7;
  uint uVar8;
  int iVar9;
  ushort local_4;
  ushort local_2;

  uVar8 = 0;
  iVar9 = 0;
  bVar6 = 1;
  if (building->class == 2) {
    if (building->state != 1) {
      bVar1 = building->model;
      if (unit_type_array_building[bVar1].next_hut == 0) {
        if (((unit_type_array_building[bVar1].flags & 0x40) != 0) &&
           ((building->workpiece != 0 || ((building->building_flags & 0x20) != 0)))) {
          iVar9 = (int)building->progress;
          uVar8 = (uint)(short)unit_type_array_vehicle[unit_type_array_building[bVar1].product].wood
          ;
        }
      }
      else {
        bVar6 = 3;
        uVar8 = (uint)unit_type_array_building[unit_type_array_building[bVar1].next_hut].wood_cost;
      }
      goto LAB_0040b5ec;
    }
    poVar7 = (T_object *)0x0;
    uVar8 = (uint)unit_type_array_building[building->model].wood_cost;
    if (((building->plan != 0) && (poVar3 = object_by_id[building->plan], (poVar3->flags2 & 1) == 0)
        ) && (poVar3->class != 0)) {
      poVar7 = poVar3;
    }
    if (poVar7 == (T_object *)0x0) goto LAB_0040b5ec;
  }
  else {
    uVar8 = (uint)unit_type_array_building[(byte)building->damage].wood_cost;
  }
  iVar9 = (int)(short)building->training_cost;
LAB_0040b5ec:
  if (building->class == 9) {
    building_plan_outside_point(building,&local_4);
  }
  else {
    sVar2 = objs0_mem[(short)building->sprite].shapes
            [(short)((int)((int)(short)building->angle +
                          ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
    local_4 = building->anchor_x + (ushort)shapes[sVar2].origin_x * -0x100 +
              shapes[sVar2].outside_x * 0x40;
    local_2 = building->anchor_y + (ushort)shapes[sVar2].origin_y * -0x100 +
              shapes[sVar2].outside_y * 0x40;
  }
  iVar4 = sum_timber_in_cell((T_position *)&local_4);
  iVar5 = (uVar8 - iVar9) - iVar4;
  if (iVar5 < 0) {
    iVar5 = 0;
  }
  if (param_2 != (uint *)0x0) {
    *param_2 = uVar8;
  }
  if (param_3 != (int *)0x0) {
    *param_3 = iVar9;
  }
  if (param_4 != (int *)0x0) {
    *param_4 = iVar4;
  }
  if (param_5 != (byte *)0x0) {
    *param_5 = bVar6;
  }
  return iVar5;
}
