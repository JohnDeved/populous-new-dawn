#include "../original.h"

// 00437010
/* Collect context bits for the cell and object under the cursor, then choose the order */

void update_click_context(char choose)

{
  byte *pbVar1;
  uint *puVar2;
  byte kind;
  sbyte owner;
  ushort id;
  T_object *plan;
  T_person *person;
  T_building *building;
  bool found;
  uint old_context;
  uint key_context;
  char yes;
  int tribe;
  uint model_id;
  int i;
  uint index;
  T_object *object;
  uint person_id;
  uint value;
  ushort *orders;
  undefined2 cell;
  ushort hover_cell;

  old_context = click_context;
  value = *(uint *)&target_cell_x;
  tribe = (int)player_tribe;
  person_id = (uint)hovered_person;
  found = false;
  model_id = (uint)hovered_model;
  click_context = 0;
  click_cell_object = 0;
  click_pointed_object = 0;
  if ((PART(held_input_flags,1,1) & 4) == 0) {
    if ((PART(held_input_flags,1,1) & 8) != 0) {
      if (((keys_down[0x1d] != 0) && (keys_up[0x1d] == 0)) ||
         ((keys_down[0x9d] != 0 && (keys_up[0x9d] == 0)))) goto LAB_004370a7;
      goto LAB_004370b1;
    }
  }
  else {
LAB_004370a7:
    click_context = 0x100000;
LAB_004370b1:
    if (((PART(held_input_flags,1,1) & 8) != 0) &&
       (((keys_down[0x1d] != 0 && (keys_up[0x1d] == 0)) ||
        ((keys_down[0x9d] != 0 && (keys_up[0x9d] == 0)))))) {
      click_context = click_context | 0x1000;
      yes = guard_post_allowed(value,
                                  CONCAT11((char)(hovered_model >> 8),player_tribe),1);
      if (yes != '\0') {
        click_context = click_context | 0x800000;
      }
    }
  }
  key_context = click_context;
  hover_cell = (ushort)value;
  if (DAT_0089d15f == '\0') {
    if ((value & 0x10000) == 0) {
      DAT_0089d15f = '\0';
      goto LAB_0043712a;
    }
  }
  else {
    DAT_0089d15f = DAT_0089d15f + -1;
LAB_0043712a:
    if ((value & 0x10000) == 0) goto LAB_004374d5;
  }
  click_context = click_context | 1;
  index = (value & 0xfe) * 2 | value & 0xfe00;
  value = (&game_state.cells[0].flags)[index];
  if ((value & 0x400) == 0) {
    if ((value & 0x200) != 0) {
      value = (&game_state.cells[0].building)[index * 2] & 0x3ff;
      building = (T_building *)object_by_id[value];
      if ((building->model < 0x12) || (0x13 < building->model)) {
        if ((building->building_flags & 0x8000) != 0) {
          click_context = key_context | 0x8001;
        }
        if (building->state == 1) {
          id = building->plan;
          object = (T_object *)0x0;
          if (((id != 0) && (plan = object_by_id[id], (plan->flags2 & 1) == 0)) &&
             (plan->class != 0)) {
            object = plan;
          }
          if (object != (T_object *)0x0) {
            click_cell_object = (uint)(short)id;
            click_context = click_context | 0x42;
            owner = object->tribe;
            goto joined_r0x0043726f;
          }
        }
        else if (building->state == 2) {
          click_context = click_context | 0x30;
          click_cell_object = (&game_state.cells[0].building)[index * 2] & 0x3ff;
          owner = building->tribe;
joined_r0x0043726f:
          found = true;
          if (owner == player_tribe) {
            found = true;
            click_context = click_context | 0x80;
          }
        }
        yes = challenged_footprint(building,player_tribe);
        if (yes != '\0') {
          click_context = click_context | 0x10000;
        }
      }
      else {
        found = true;
        click_context = key_context | 0x11;
        if (building->model == 0x12) {
          click_context = key_context | 0x80011;
        }
        click_cell_object = value;
        if (building->model == 0x13) {
          click_context = click_context | 0x200000;
        }
      }
    }
  }
  else {
    found = true;
    click_cell_object = (&game_state.cells[0].building)[index * 2] & 0x3ff;
    click_context = key_context | 3;
    if (((T_person *)object_by_id[click_cell_object])->tribe == player_tribe) {
      click_context = key_context | 0x83;
    }
    yes = challenged_footprint((T_person *)object_by_id[click_cell_object],player_tribe);
    if (yes != '\0') {
      click_context = click_context | 0x10000;
    }
  }
  if ((!found) && (id = (&game_state.cells[0].first_object)[index * 2], id != 0)) {
    for (person = (T_person *)object_by_id[(short)id]; person != (T_person *)0x0;
        person = (T_person *)object_by_id[person->cell_next]) {
      if (person->class == 1) {
        if (((person->tribe != -1) && (player_tribe != person->tribe)) &&
           ((i = spy_shows_tribe(person,(int)player_tribe), i == 0 && (person->speed == 0)
            ))) {
          click_context = click_context | 0x100;
        }
      }
      else if (person->class == 5) {
        kind = person->model;
        if ((unit_type_array_scenery[kind].flags & 4) == 0) {
          if ((kind == 0xe) && (((T_object *)person)->field_0x88 == 1)) {
            click_cell_object = (uint)person->id;
            click_context = click_context | 0x200;
          }
          else if (kind == 9) {
            cell = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
            for (object = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [((cell & 0xfe) * 2 | cell & 0xfe00) * 2]];
                object != (T_object *)0x0; object = object_by_id[object->cell_next]) {
              if (((object->class == 6) && (object->model == 6)) &&
                 ((object->field_0x6d & 1) != 0)) {
                click_cell_object = (uint)person->id;
                click_context = click_context | 0x800;
              }
            }
          }
        }
        else {
          click_cell_object = (uint)person->id;
          click_context = click_context | 0x18;
        }
      }
    }
  }
  id = (&game_state.cells[0].first_object)[index * 2];
  if (id != 0) {
    for (object = object_by_id[(short)id]; object != (T_object *)0x0;
        object = object_by_id[object->cell_next]) {
      if ((object->class == 10) && (object->model == 0x10)) {
        click_cell_object = (uint)object->id;
        click_context = click_context | 0x801000;
      }
    }
  }
LAB_004374d5:
  if (model_id != 0) {
    object = object_by_id[model_id];
    if (object->class == 5) {
      if ((unit_type_array_scenery[object->model].flags & 4) != 0) {
        click_context = click_context | 8;
        click_pointed_object = model_id;
      }
    }
    else if ((object->class == 4) && (yes = vehicle_boardable(object), yes != '\0')) {
      click_cell_object = (uint)object->id;
      click_context = click_context | 0x410;
    }
  }
  value = click_context;
  if (person_id != 0) {
    object = object_by_id[person_id];
    kind = object->class;
    if (kind == 1) {
      owner = object->tribe;
      if ((owner == -1) || (player_tribe == owner)) {
        if ((object->model == 7) && (player_tribe == owner)) {
          click_context = click_context | 0x40000;
          click_pointed_object = person_id;
        }
      }
      else {
        click_context = click_context | 4;
        if ((((PART(held_input_flags,1,1) & 4) != 0) || (object->model == 7)) ||
           (click_pointed_object = person_id, object->model == 4)) {
          click_context = value | 0x1000004;
          click_pointed_object = person_id;
        }
      }
    }
    else if (kind == 5) {
      if ((unit_type_array_scenery[object->model].flags & 4) != 0) {
        click_context = click_context | 8;
        click_pointed_object = person_id;
      }
    }
    else if (((kind == 6) && (object->model == 2)) &&
            (yes = object_outside_building(object), yes != '\0')) {
      click_context = click_context | 0x20000;
      click_pointed_object = person_id;
    }
  }
  if (pointed_tribe != -1) {
    click_context = click_context | 0x2000;
    DAT_00895e9c = '\x01';
  }
  if (pointed_building != '\0') {
    click_context = click_context | 0x400000;
    DAT_00895e9c = '\x01';
  }
  if ((DAT_00895e8e != hover_cell) || (click_context != old_context)) {
    DAT_00895e9c = '\x01';
  }
  DAT_00895e8e = hover_cell;
  if ((DAT_00895e9c != '\0') && (choose != '\0')) {
    game_state.tribes[tribe].selected_models = 0;
    value = game_state.tribes[tribe].flags;
    game_state.tribes[tribe].flags = value | 4;
    game_state.tribes[tribe].flags = value & 0xffffffbf | 4;
    for (person = game_state.tribes[tribe].people; person != (T_person *)0x0;
        person = (T_person *)person->next_in_list) {
      if ((person->selection_flags & 0x80) != 0) {
        pbVar1 = &game_state.tribes[tribe].selected_models;
        *pbVar1 = *pbVar1 | '\x01' << (person->model & 0x1f);
        if ((person->flags4 & 0x800) == 0) {
          puVar2 = &game_state.tribes[tribe].flags;
          *puVar2 = *puVar2 & 0xfffffffb;
        }
        if (person->vehicle == 0) {
          found = false;
          i = 0;
          orders = person->orders;
          do {
            id = *orders;
            if (id != 0) {
              if (((game_state.orders + id != (T_order *)0x0) &&
                  ((game_state.orders[id].flags & 1) == 0)) &&
                 (game_state.orders[id].command == 0x16)) {
                found = true;
                break;
              }
            }
            orders = orders + 1;
            i = i + 1;
          } while (i < 8);
          if (!found) goto LAB_00437706;
        }
        puVar2 = &game_state.tribes[tribe].flags;
        *puVar2 = *puVar2 | 0x40;
      }
LAB_00437706:;
    }
    choose_context_command();
    DAT_00895e9c = '\0';
  }
  if (click_choices[click_choice] == 0x10) {
    load_level_flags = load_level_flags | 0x10;
  }
  else {
    load_level_flags = load_level_flags & 0xffffffef;
  }
  move_command_allowed();
  order_pointer = order_cursor_picture();
  return;
}
