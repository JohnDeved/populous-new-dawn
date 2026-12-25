#include "../original.h"

// 004ba410
/* Final removal of a plan */

void remove_building_plan(T_building *building)

{
  uint *puVar1;
  byte bVar2;
  T_object *poVar3;
  bool bVar4;
  ushort uVar5;
  T_object *poVar6;
  undefined4 local_a;
  undefined2 local_6;
  undefined1 uStack_5;
  undefined1 local_4;
  undefined1 uStack_3;
  undefined2 local_2;
  undefined1 uStack_1;

  building_plan_outside_point(building,(int)&local_a + 2);
  PART(local_a,0,2) = CONCAT11(uStack_5,(char)((ushort)PART(local_a,2,2) >> 8));
  bVar4 = false;
  puVar1 = &game_state.cells[0].flags + (((ushort)local_a & 0xfe) * 2 | (ushort)local_a & 0xfe00);
  *puVar1 = *puVar1 & 0xffffbfff;
  PART(local_a,0,2) = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
  uVar5 = (&game_state.cells[0].building)
          [(((ushort)local_a & 0xfe) * 2 | (ushort)local_a & 0xfe00) * 2] & 0x3ff;
  if (uVar5 != 0) {
    poVar3 = object_by_id[uVar5];
    poVar6 = (T_object *)0x0;
    if (((poVar3->flags2 & 1) == 0) && (poVar3->class != 0)) {
      poVar6 = poVar3;
    }
    if (poVar6 != (T_object *)0x0) {
      if (poVar6->class == 2) {
        record_building_attacker(poVar6,(char)building->growth);
        bVar2 = poVar6->model;
      }
      else {
        if ((poVar6->class != 9) || (*(short *)&poVar6->field_0x92 == 0)) goto LAB_004ba50a;
        bVar2 = object_by_id[*(short *)&poVar6->field_0x92]->model;
      }
      if (bVar2 == 10) {
        bVar4 = true;
      }
    }
  }
LAB_004ba50a:
  if (((char)building->damage == '\n') && (!bVar4)) {
    local_a = CONCAT31(((B3 *)((uint8_t *)&(local_a) + 1))->v,(char)(building->x >> 8)) & 0xfffffffe;
    local_a = CONCAT22(PART(local_a,2,2),CONCAT11((char)(building->y >> 8),(undefined1)local_a)) &
              0xfffffeff;
    empty_42cfc0(local_a);
  }
  building_plan_outside_point(building,&local_4);
  local_a = CONCAT31(((B3 *)((uint8_t *)&(local_a) + 1))->v,uStack_3) & 0xfffffffe;
  local_a = CONCAT22(PART(local_a,2,2),CONCAT11(uStack_1,(undefined1)local_a)) & 0xfffffeff;
  end_timber_search(&building->wood_search,local_a);
  remove_object((T_object *)building);
  return;
}
