#include "../original.h"

// 0045ff30
/* Computer: send the Shaman into an own Tower at the script's defence post, or let her stand there
    */

void step_shaman_defense_post(T_tribe *param_1)

{
  ushort *puVar1;
  T_object *object;
  T_person *person;
  int iVar2;
  uint uVar3;
  uint uVar4;
  bool bVar5;
  byte bStack_5;
  short local_4;
  short local_2;

  person = (T_person *)tribe_get_shaman(param_1);
  if ((((param_1->computer_flags & 0x100) == 0) || (person == (T_person *)0x0)) ||
     ((iVar2 = is_person_available(person), iVar2 == 0 && (param_1->post_state != 0)))) {
    bVar5 = false;
  }
  else {
    iVar2 = count_tasks_of_type(param_1,2);
    bVar5 = iVar2 == 0;
  }
  if ((bVar5) && ((char)game_state.turn != '\0')) {
    switch(param_1->post_state) {
    case 0:
      param_1->post_state = 1;
      return;
    case 1:
      param_1->post_state = 2;
      param_1->post_search_index = 0;
      param_1->post_search_step = 1;
      param_1->post_search_limit = 9;
      param_1->post_search_cell = param_1->shaman_post_cell;
      return;
    case 2:
      puVar1 = &param_1->post_found_tower;
      iVar2 = find_defense_post_tower(param_1,person,3,4,&param_1->post_found_cell,puVar1);
      if (iVar2 == 0x14) {
        object = object_by_id[(short)*puVar1];
        if ((uint)unit_type_array_building[object->model].slots == (int)(char)object->field_0xa6) {
          if ((uint)person->id == (int)*(short *)&object->field_0x86) {
            param_1->post_state = 3;
            return;
          }
          leave_building_slot(object,0);
        }
        param_1->post_state = 3;
        if ((person_state_types[person->state].flags & 8) != 0) {
          order_enter_building(person,(int)object_by_id[(short)*puVar1]);
          return;
        }
        param_1->post_state = 0;
        return;
      }
      if (iVar2 == 2) {
        param_1->post_state = 4;
        return;
      }
      break;
    case 3:
      if ((person->flags2 & 0x800000) != 0) {
        param_1->post_state = 7;
        return;
      }
      iVar2 = is_route_blocked(person);
      if (iVar2 != 0) {
        param_1->post_state = 0;
        return;
      }
      break;
    case 4:
      param_1->post_state = 5;
      param_1->post_search_index = 0;
      return;
    case 5:
      iVar2 = find_defense_post_cell(param_1,person,3);
      if (iVar2 == 0x16) {
        param_1->post_state = 6;
        return;
      }
      if (iVar2 == 2) {
        param_1->post_state = 0;
        return;
      }
      break;
    case 6:
      bStack_5 = (byte)(param_1->post_found_cell >> 8) & 0xfe;
      local_4 = ((param_1->post_found_cell & 0xfe) + 1) * 0x100;
      local_2 = (bStack_5 + 1) * 0x100;
      uVar3 = (int)(short)person->x - (int)local_4;
      uVar4 = (int)uVar3 >> 0x1f;
      iVar2 = (uVar3 ^ uVar4) - uVar4;
      if (0x7fff < iVar2) {
        iVar2 = 0xffff - iVar2;
      }
      if (iVar2 < 0x400) {
        uVar3 = (int)(short)person->y - (int)local_2;
        uVar4 = (int)uVar3 >> 0x1f;
        iVar2 = (uVar3 ^ uVar4) - uVar4;
        if (0x7fff < iVar2) {
          iVar2 = 0xffff - iVar2;
        }
        if (iVar2 < 0x400) {
          param_1->post_state = 7;
          return;
        }
      }
      iVar2 = order_walk_to(person,(uint *)&local_4);
      if (iVar2 == 0) {
        param_1->post_state = 0;
        return;
      }
      break;
    case 7:
      param_1->post_search_step = 9;
      param_1->post_search_limit = 0x51;
      param_1->post_search_cell = param_1->shaman_post_cell;
      return;
    }
  }
  else {
    param_1->post_state = 0;
  }
  return;
}
