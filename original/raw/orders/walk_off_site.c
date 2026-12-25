#include "../original.h"

// 00439580
/* WARNING: Removing unreachable block (ram,0x00439608) */
/* WARNING: Removing unreachable block (ram,0x00439612) */
/* Walk in a random direction until off T_building cells; at shore sites roughly door outward */

undefined4 walk_off_site(T_person *person)

{
  T_building_plan *plan;
  ushort uVar1;
  undefined4 in_EAX;
  uint uVar2;
  uint uVar3;
  undefined1 uVar4;
  uint uVar5;
  undefined2 local_12;
  short local_8;
  short local_6;
  short local_4;
  short local_2;

  uVar4 = 0;
  uVar1 = person->assignment;
  uVar5 = CONCAT22((short)((uint)in_EAX >> 0x10),uVar1);
  if ((uVar1 & 0x10) != 0) {
    person->assignment = uVar1 & 0xffef;
    plan = (T_building_plan *)object_by_id[person->work_target];
    if ((unit_type_array_building[plan->building_model].flags & 0x200) == 0) {
      uVar5 = game_state.random * 0x24a1 + 0x24df;
      uVar5 = uVar5 >> 0xd | uVar5 * 0x80000;
      game_state.random = uVar5;
    }
    else {
      building_plan_outside_point(plan,&local_4);
      building_plan_inside_point(plan,&local_8);
      uVar5 = (uint)(ushort)(local_4 - local_8);
      uVar2 = (uint)(ushort)(local_2 - local_6);
      if (0x7fff < uVar5) {
        uVar5 = uVar5 - 0x10000;
      }
      if (0x7fff < uVar2) {
        uVar2 = uVar2 - 0x10000;
      }
      uVar1 = calc_angle(uVar5,-uVar2);
      uVar3 = game_state.random * 0x24a1 + 0x24df;
      uVar2 = uVar3 >> 0xd;
      uVar5 = (uVar1 & 0x7ff) + ((uVar2 & 0x3ff) - 0x200);
      game_state.random = uVar2 | uVar3 * 0x80000;
    }
    start_walking(person);
    release_route((T_object *)person);
    person->turn_x = (ushort)uVar5 & 0x7ff;
    uVar5 = person->flags2;
    person->flags2 = uVar5 | 0x80;
    uVar5 = uVar5 | 0x1080;
    person->flags2 = uVar5;
  }
  if ((person->counter & 3) == 0) {
    local_12 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
    uVar5 = (local_12 & 0xfe) * 2 | local_12 & 0xfe00;
    if (((&game_state.cells[0].building)[uVar5 * 2] & 0x3ff) == 0) {
      uVar4 = 1;
    }
  }
  return CONCAT31((int3)(uVar5 >> 8),uVar4);
}
