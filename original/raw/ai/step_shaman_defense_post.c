#include "../original.h"

// 0045ff30
/* Computer: send the Shaman into an own Tower at the script's defence post, or let her stand there
    */

void step_shaman_defense_post(T_tribe *tribe)

{
  ushort *tower_id;
  T_object *tower;
  T_person *shaman;
  int result;
  uint uVar3;
  uint uVar4;
  bool may_guard;
  short goal [2];

  shaman = (T_person *)tribe_get_shaman(tribe);
  if ((((tribe->computer_flags & 0x100) == 0) || (shaman == (T_person *)0x0)) ||
     ((result = is_person_available(shaman), result == 0 && (tribe->post_state != 0)))) {
    may_guard = false;
  }
  else {
    result = count_tasks_of_type(tribe,2);
    may_guard = result == 0;
  }
  if ((may_guard) && ((char)game_state.turn != '\0')) {
    switch(tribe->post_state) {
    case 0:
      tribe->post_state = 1;
      return;
    case 1:
      tribe->post_state = 2;
      tribe->post_search_index = 0;
      tribe->post_search_step = 1;
      tribe->post_search_limit = 9;
      tribe->post_search_cell = tribe->shaman_post_cell;
      return;
    case 2:
      tower_id = &tribe->post_found_tower;
      result = find_defense_post_tower(tribe,shaman,3,4,&tribe->post_found_cell,tower_id);
      if (result == 0x14) {
        tower = object_by_id[(short)*tower_id];
        if ((uint)unit_type_array_building[tower->model].slots == (int)(char)tower->field_0xa6) {
          if ((uint)shaman->id == (int)*(short *)&tower->field_0x86) {
            tribe->post_state = 3;
            return;
          }
          leave_building_slot(tower,0);
        }
        tribe->post_state = 3;
        if ((person_state_types[shaman->state].flags & 8) != 0) {
          order_enter_building(shaman,(int)object_by_id[(short)*tower_id]);
          return;
        }
        tribe->post_state = 0;
        return;
      }
      if (result == 2) {
        tribe->post_state = 4;
        return;
      }
      break;
    case 3:
      if ((shaman->flags2 & 0x800000) != 0) {
        tribe->post_state = 7;
        return;
      }
      result = is_route_blocked(shaman);
      if (result != 0) {
        tribe->post_state = 0;
        return;
      }
      break;
    case 4:
      tribe->post_state = 5;
      tribe->post_search_index = 0;
      return;
    case 5:
      result = find_defense_post_cell(tribe,shaman);
      if (result == 0x16) {
        tribe->post_state = 6;
        return;
      }
      if (result == 2) {
        tribe->post_state = 0;
        return;
      }
      break;
    case 6:
      goal[0] = ((tribe->post_found_cell & 0xfe) + 1) * 0x100;
      goal[1] = (((tribe->post_found_cell >> 8) & 0xfe) + 1) * 0x100;
      uVar3 = (int)(short)shaman->x - (int)goal[0];
      uVar4 = (int)uVar3 >> 0x1f;
      result = (uVar3 ^ uVar4) - uVar4;
      if (0x7fff < result) {
        result = 0xffff - result;
      }
      if (result < 0x400) {
        uVar3 = (int)(short)shaman->y - (int)goal[1];
        uVar4 = (int)uVar3 >> 0x1f;
        result = (uVar3 ^ uVar4) - uVar4;
        if (0x7fff < result) {
          result = 0xffff - result;
        }
        if (result < 0x400) {
          tribe->post_state = 7;
          return;
        }
      }
      result = order_walk_to(shaman,(uint *)goal);
      if (result == 0) {
        tribe->post_state = 0;
        return;
      }
      break;
    case 7:
      tribe->post_search_step = 9;
      tribe->post_search_limit = 0x51;
      tribe->post_search_cell = tribe->shaman_post_cell;
      return;
    }
  }
  else {
    tribe->post_state = 0;
  }
  return;
}
