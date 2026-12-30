#include "../original.h"

// 0050b340
/* WARNING: Removing unreachable block (ram,0x0050b4c6) */
/* WARNING: Removing unreachable block (ram,0x0050b4d0) */
/* Blast wave limited to one cell; no caller of its effect 56 was found */

void step_cell_blast(T_object *object)

{
  T_person *person;
  int iVar1;
  bool bVar2;
  int iVar3;
  char cVar4;
  ushort uVar5;
  uint uVar6;
  int iVar7;
  uint uVar8;
  bool bVar9;
  bool local_f;
  ushort local_e;
  int local_8;

  iVar3 = blast_friend_limit;
  bVar9 = false;
  local_8 = 0;
  local_e = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  for (person = (T_person *)
                object_by_id
                [(short)(&game_state.cells[0].first_object)
                        [((local_e & 0xfe) * 2 | local_e & 0xfe00) * 2]]; person != (T_person *)0x0;
      person = (T_person *)object_by_id[person->cell_next]) {
    if ((person->flags4 & 0x100) != 0) {
      bVar2 = true;
      local_f = false;
      if (person->class == 1) {
        cVar4 = objects_allied((T_object *)person,object);
        bVar9 = cVar4 != '\0';
        if ((object->field_0x7b == '\0') && (bVar9)) {
          bVar2 = false;
        }
        if ((person->model == 7) && (person->tribe == object->tribe)) {
          bVar2 = false;
        }
        if (person->model == 8) {
          bVar2 = false;
        }
        if (person->vehicle != 0) {
          bVar2 = false;
        }
        local_f = (person->flags3 & 0x20000) != 0;
        if (local_f) {
          bVar2 = false;
        }
        local_f = !local_f;
        if (bVar9) {
          if (local_8 < iVar3) {
            local_8 = local_8 + 1;
          }
          else {
            bVar2 = false;
            local_f = false;
          }
        }
      }
      if ((person->flags3 & 0x8000) != 0) {
        bVar2 = false;
        local_f = false;
      }
      if (bVar2) {
        if ((((object->field_0x7a & 1) != 0) && (person->class == 1)) && (person->state != 0x1a)) {
          if ((person->flags2 & 0x100000) == 0) {
            person->previous_state = person->state;
            empty_unit_function(person);
            person->state = 0x1a;
            init_object_state((T_object *)person);
          }
          person->burn_trail = 0x18;
        }
        uVar8 = person->flags2;
        person->flags2 = uVar8 | 0x2000;
        person->flags2 = uVar8 | 0x82000;
        if (object->field_0x7c == '\0') {
          person->flags3 = person->flags3 | 8;
        }
        uVar8 = (uint)(ushort)(object->x - person->x);
        uVar6 = (uint)(ushort)(object->y - person->y);
        if (0x7fff < uVar8) {
          uVar8 = uVar8 - 0x10000;
        }
        if (0x7fff < uVar6) {
          uVar6 = uVar6 - 0x10000;
        }
        uVar5 = calc_angle(uVar8,-uVar6);
        iVar7 = calc_distance_toroidal((short *)&person->x,(short *)&object->x);
        if (iVar7 < 0) {
          iVar7 = 0;
        }
        iVar1 = *(int *)&object->field_0x6c;
        if (iVar1 < iVar7) {
          iVar7 = iVar1;
        }
        ground_velocity(&person->push_x,(T_position *)&person->x,
                        ((iVar1 - iVar7) * (int)*(short *)&object->field_0x74) / iVar1,
                        (uVar5 & 0x7ff) + 0x400 & 0x7ff);
        person->push_height =
             person->push_height +
             (short)(((*(int *)&object->field_0x6c - iVar7) * (int)*(short *)&object->draw_stage) /
                    *(int *)&object->field_0x6c);
        if ((person->class == 1) && (person->state == 0x1a)) {
          person->flags4 = person->flags4 | 0x2000;
        }
      }
      if ((local_f) && (refresh_person_animation(person), !bVar9)) {
        if ((object->field_0x7d != '\0') && (person->tribe != -1)) {
          uVar6 = game_state.random * 0x24a1 + 0x24df;
          uVar8 = uVar6 >> 0xd;
          game_state.random = uVar8 | uVar6 * 0x80000;
          person->burn_trail = ((byte)uVar8 & 0xf) + 0x10;
        }
        damage_person(person,object->tribe,blast_damage_person,'\0');
        if ((person->flags4 & 0x800) != 0) {
          delete_object(person);
        }
      }
    }
  }
  remove_object(object);
  return;
}
