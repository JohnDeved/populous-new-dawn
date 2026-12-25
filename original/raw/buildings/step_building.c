#include "../original.h"

// 00403280
/* Per-turn building visit: entry clocks, defence, shaking, births, damage */

void step_building(T_building *object)

{
  ushort *puVar1;
  uint uVar2;
  T_person *ppVar3;
  bool bVar4;
  byte bVar5;
  char cVar6;
  uint uVar7;
  sbyte sVar8;
  T_person *person;

  if ((object->model != 0x12) || (((byte)level_flags_1 & 0x40) == 0)) {
    if ((object->flags2 & 0x8000000) != 0) {
      object->flags2 = object->flags2 & 0xf7ffffff;
      building_model_position(object);
      register_building_footprint(object,'\x01');
      if (object->model != 10) {
        level_building_ground(object);
      }
    }
    if ((object->counter & 0x1f) == 0) {
      *(byte *)&object->building_flags = (byte)object->building_flags | 4;
    }
    if (object->entry_delay != 0) {
      object->entry_delay = object->entry_delay - 1;
    }
    if ((object->flags2 & 0x2000000) == 0) {
      if ((object->flags2 & 4) != 0) {
        step_building_terrain(object);
      }
      uVar2 = object->flags2;
      if ((uVar2 & 8) != 0) {
        bVar5 = object->attacker;
        object->flags2 = uVar2 & 0xfffffff7;
        if (((unit_type_array_building[object->model].flags & 0x10000) == 0) && (object->state != 4)
           ) {
          if ((uVar2 & 0x100000) == 0) {
            empty_unit_function(object);
            object->state = 4;
            init_object_state((T_object *)object);
          }
          if (bVar5 != 0xff) {
            object->attacker = bVar5;
          }
        }
      }
    }
    if ((object->flags3 & 0x40) == 0) {
      if ((object->entry_timer != 0) &&
         (bVar5 = object->entry_timer - 1, object->entry_timer = bVar5, bVar5 == 0)) {
        object->entering = 0;
      }
    }
    else if (object->entering == 0) {
      object->flags3 = object->flags3 & 0xffffffbf;
    }
    else if ((object->counter & 7) == 0) {
      object->entering = object->entering + -1;
    }
    step_attack_reservation((T_object *)object);
    if ((object->building_flags & 1) != 0) {
      object->building_flags = object->building_flags & 0xfffe;
    }
    if ((object->building_flags & 2) != 0) {
      sVar8 = object->phase_timer + -1;
      object->phase_timer = sVar8;
      if (sVar8 < 1) {
        *(byte *)&object->render_flags = (byte)object->render_flags | 0x20;
        object->tilt = 0;
        object->roll = 0;
        object->building_flags = object->building_flags & 0xfffd;
      }
      else {
        object->roll = (-(ushort)((object->counter & 2) == 0) & 0xfffc) + 2;
        object->tilt = (-(ushort)(((int)(char)object->counter + 1U & 2) == 0) & 0xfffc) + 2;
      }
    }
    clear_ended_assault(object);
    if ((object->building_flags & 0x40) != 0) {
      uVar7 = game_state.random * 0x24a1 + 0x24df;
      uVar2 = uVar7 >> 0xd;
      game_state.random = uVar2 | uVar7 * 0x80000;
      object->damage = object->damage + ((ushort)uVar2 & 0x7f) + 0x18;
    }
    process_building_damage(object);
    step_flame_frame(object);
    if ((object->flags2 & 1) == 0) {
      if ((unit_type_array_building[object->model].flags & 0x800) != 0) {
        person = (T_person *)0x0;
        if (((object->queue_head != 0) &&
            (ppVar3 = (T_person *)object_by_id[object->queue_head], (ppVar3->flags2 & 1) == 0)) &&
           (ppVar3->class != 0)) {
          person = ppVar3;
        }
        bVar4 = true;
        while (person != (T_person *)0x0) {
          cVar6 = is_queued_at_building((int)object,person);
          if (cVar6 == '\0') {
            bVar4 = false;
          }
          puVar1 = &person->reservation_next;
          person = (T_person *)0x0;
          if (((*puVar1 != 0) &&
              (ppVar3 = (T_person *)object_by_id[*puVar1], (ppVar3->flags2 & 1) == 0)) &&
             (ppVar3->class != 0)) {
            person = ppVar3;
          }
        }
        if (!bVar4) {
          prune_building_queue(object);
        }
      }
      switch(object->state) {
      case 2:
        if (((byte)game_state.game_flags & 0x20) == 0) {
          uVar2 = unit_type_array_building[object->model].flags;
          if ((uVar2 & 0x20) == 0) {
            if ((uVar2 & 1) == 0) {
              if ((uVar2 & 0x40) != 0) {
                step_workshop(object);
              }
            }
            else {
              step_training_conversion(object);
            }
          }
          else {
            call_people_inside(object);
          }
          step_hut_upgrade(object);
          step_hut_birth(object);
          if ((object->counter & 0x1f) == 0) {
            update_occupancy_smoke(object);
            return;
          }
        }
        break;
      case 3:
        step_building_collapse(object);
        return;
      case 4:
        step_building_burn(object);
        return;
      case 5:
        step_vault_sinking(object);
        return;
      case 6:
        follow_linked_object(object,&object->progress);
      }
    }
  }
  return;
}
