#include "../original.h"

// 0050b740
/* WARNING: Removing unreachable block (ram,0x0050b965) */
/* WARNING: Removing unreachable block (ram,0x0050b96f) */
/* Push and hurt objects as the wave grows */

void step_blast_wave(T_object *object)

{
  T_person *person;
  T_building *building;
  bool bVar1;
  byte index;
  char cVar2;
  ushort uVar3;
  uint uVar4;
  uint uVar5;
  int iVar6;
  short sVar7;
  bool bVar8;
  bool local_23;
  ushort local_22;
  undefined2 local_20;
  char local_1e;
  char cStack_1d;
  struct __attribute__((packed)) { uint local_18; uint local_14; int local_10; uint local_c; int local_8; int local_4; } frame_18;

  frame_18.local_18 = 0;
  frame_18.local_14 = 0;
  bVar8 = false;
  frame_18.local_8 = 0;
  frame_18.local_4 = blast_friend_limit;
  index = start_cell_search('\x02',0,0,(byte)*(undefined2 *)&object->field_0x70);
  if (index != 0) {
    local_22 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
    cVar2 = next_search_cell(index,&frame_18.local_18,&frame_18.local_14);
    while (cVar2 != '\0') {
      local_1e = (char)local_22;
      cStack_1d = (char)(local_22 >> 8);
      local_20 = CONCAT11((char)frame_18.local_14 * '\x02' + cStack_1d,(char)frame_18.local_18 * '\x02' + local_1e);
      uVar4 = (local_20 & 0xfe) * 2 | local_20 & 0xfe00;
      frame_18.local_10 = uVar4 * 4 + 0x8a03e4;
      for (person = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar4 * 2]];
          person != (T_person *)0x0; person = (T_person *)object_by_id[person->cell_next]) {
        if ((person->flags4 & 0x100) != 0) {
          bVar1 = true;
          local_23 = false;
          cVar2 = objects_allied((T_object *)person,object);
          bVar8 = cVar2 != '\0';
          if (person->class == 1) {
            if ((person->model == 7) && (person->tribe == object->tribe)) {
              bVar1 = false;
            }
            if (person->model == 8) {
              bVar1 = false;
            }
            if ((object->field_0x7b == '\0') && (bVar8)) {
              bVar1 = false;
            }
            if (person->vehicle != 0) {
              bVar1 = false;
            }
            local_23 = (person->flags3 & 0x20000) != 0;
            if (local_23) {
              bVar1 = false;
            }
            local_23 = !local_23;
            if (bVar8) {
              if (*(int *)&object->field_0x68 == 1) {
                if (frame_18.local_8 < frame_18.local_4) {
                  frame_18.local_8 = frame_18.local_8 + 1;
                }
                else {
                  bVar1 = false;
                  local_23 = false;
                }
              }
              else {
                bVar1 = false;
                local_23 = false;
              }
            }
          }
          else if (person->class == 4) {
            damage_vehicle(person,object->tribe,blast_damage_person);
          }
          if ((person->flags3 & 0x8000) != 0) {
            bVar1 = false;
            local_23 = false;
          }
          if (bVar1) {
            if ((((object->field_0x7a & 1) != 0) && (person->class == 1)) && (person->state != 0x1a)
               ) {
              if ((person->flags2 & 0x100000) == 0) {
                person->previous_state = person->state;
                empty_unit_function(person);
                person->state = 0x1a;
                init_object_state((T_object *)person);
              }
              person->burn_trail = 0x18;
            }
            uVar4 = person->flags2;
            person->flags2 = uVar4 | 0x2000;
            person->flags2 = uVar4 | 0x82000;
            if (object->field_0x7c == '\0') {
              person->flags3 = person->flags3 | 8;
            }
            uVar4 = (uint)(ushort)(object->x - person->x);
            uVar5 = (uint)(ushort)(object->y - person->y);
            if (0x7fff < uVar4) {
              uVar4 = uVar4 - 0x10000;
            }
            if (0x7fff < uVar5) {
              uVar5 = uVar5 - 0x10000;
            }
            uVar3 = calc_angle(uVar4,-uVar5);
            iVar6 = calc_distance_toroidal((short *)&person->x,(short *)&object->x);
            if (iVar6 < 0) {
              iVar6 = 0;
            }
            if (*(int *)&object->field_0x6c < iVar6) {
              iVar6 = *(int *)&object->field_0x6c;
            }
            ground_velocity(&person->push_x,(T_position *)&person->x,
                            ((int)*(short *)&object->field_0x74 *
                            (*(int *)&object->field_0x6c - iVar6)) / *(int *)&object->field_0x6c,
                            (uVar3 & 0x7ff) + 0x400 & 0x7ff);
            person->push_height =
                 person->push_height +
                 (short)(((int)*(short *)&object->draw_stage * (*(int *)&object->field_0x6c - iVar6)
                         ) / *(int *)&object->field_0x6c);
            if ((person->class == 1) && (person->state == 0x1a)) {
              person->flags4 = person->flags4 | 0x2000;
            }
          }
          if ((local_23) && (refresh_person_animation(person), !bVar8)) {
            if ((object->field_0x7d != '\0') && ((local_20 == local_22 && (person->tribe != -1)))) {
              uVar5 = game_state.random * 0x24a1 + 0x24df;
              uVar4 = uVar5 >> 0xd;
              frame_18.local_c = uVar4 | uVar5 * 0x80000;
              game_state.random = frame_18.local_c;
              person->burn_trail = ((byte)uVar4 & 0xf) + 0x10;
            }
            iVar6 = blast_damage_person;
            if ((PART(load_level_flags,3,1) & 4) != 0) {
              iVar6 = person->life + 1;
            }
            damage_person(person,object->tribe,iVar6,'\0');
            if (((person->flags4 & 0x800) != 0) && (local_20 == local_22)) {
              delete_object(person);
            }
          }
        }
        if ((person->class == 2) ||
           ((person->class == 5 && ((unit_type_array_scenery[person->model].flags & 0x40000) != 0)))
           ) {
          if (person->recovery_counter == 0) {
            person->recovery_counter = 1;
            person->motion_timer = local_22;
          }
          if (((object->field_0x7c == '\0') && (person->class == 2)) && (!bVar8)) {
            damage_building((T_building *)person,(short)blast_damage_building,object->tribe);
          }
        }
      }
      uVar3 = *(ushort *)(frame_18.local_10 + 8) & 0x3ff;
      if ((uVar3 != 0) && ((*(byte *)(frame_18.local_10 + 1) & 2) != 0)) {
        building = (T_building *)object_by_id[uVar3];
        if (building->recovery_counter == 0) {
          building->recovery_counter = 1;
          building->motion_timer = local_22;
        }
        if ((object->field_0x7c == '\0') &&
           (cVar2 = objects_allied((T_object *)building,object), cVar2 == '\0')) {
          damage_building(building,(short)blast_damage_building,object->tribe);
        }
      }
      cVar2 = next_search_cell(index,&frame_18.local_18,&frame_18.local_14);
    }
    end_cell_search(index);
  }
  object->field_0x7c = 1;
  iVar6 = *(int *)&object->field_0x68 + -1;
  *(int *)&object->field_0x68 = iVar6;
  if (iVar6 < 1) {
    remove_object(object);
  }
  else {
    sVar7 = *(short *)&object->field_0x76 + *(short *)&object->field_0x70;
    *(short *)&object->field_0x70 = sVar7;
    if (*(short *)&object->field_0x72 < sVar7) {
      *(short *)&object->field_0x70 = *(short *)&object->field_0x72;
      return;
    }
  }
  return;
}
