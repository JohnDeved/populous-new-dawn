#include "../original.h"

// 00437010
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Collect context bits for the cell and object under the cursor, then choose the order */

void update_click_context(char param_1)

{
  byte *pbVar1;
  uint *puVar2;
  byte bVar3;
  sbyte sVar4;
  ushort uVar5;
  T_object *poVar6;
  T_person *ppVar7;
  bool bVar8;
  uint uVar9;
  uint uVar10;
  char cVar11;
  int iVar12;
  uint uVar13;
  int iVar14;
  uint uVar15;
  T_object *poVar16;
  uint uVar17;
  uint uVar18;
  ushort *puVar19;
  undefined2 local_12;
  short local_10;

  uVar9 = click_context;
  uVar18 = _minimap_centre_x;
  iVar12 = (int)player_tribe;
  uVar17 = (uint)hovered_person;
  bVar8 = false;
  uVar13 = (uint)hovered_model;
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
      cVar11 = guard_post_allowed(_minimap_centre_x,
                                  CONCAT11((char)(hovered_model >> 8),player_tribe),1);
      if (cVar11 != '\0') {
        click_context = click_context | 0x800000;
      }
    }
  }
  uVar10 = click_context;
  local_10 = (short)uVar18;
  if (DAT_0089d15f == '\0') {
    if ((uVar18 & 0x10000) == 0) {
      DAT_0089d15f = '\0';
      goto LAB_0043712a;
    }
  }
  else {
    DAT_0089d15f = DAT_0089d15f + -1;
LAB_0043712a:
    if ((uVar18 & 0x10000) == 0) goto LAB_004374d5;
  }
  click_context = click_context | 1;
  uVar15 = (uVar18 & 0xfe) * 2 | uVar18 & 0xfe00;
  uVar18 = (&game_state.cells[0].flags)[uVar15];
  if ((uVar18 & 0x400) == 0) {
    if ((uVar18 & 0x200) != 0) {
      uVar18 = (&game_state.cells[0].building)[uVar15 * 2] & 0x3ff;
      ppVar7 = (T_person *)object_by_id[uVar18];
      if ((ppVar7->model < 0x12) || (0x13 < ppVar7->model)) {
        if ((*(ushort *)((int)&ppVar7->immediate_order + 1) & 0x8000) != 0) {
          click_context = uVar10 | 0x8001;
        }
        if (ppVar7->state == 1) {
          uVar5 = *(ushort *)&ppVar7->resting_slot;
          poVar16 = (T_object *)0x0;
          if (((uVar5 != 0) && (poVar6 = object_by_id[uVar5], (poVar6->flags2 & 1) == 0)) &&
             (poVar6->class != 0)) {
            poVar16 = poVar6;
          }
          if (poVar16 != (T_object *)0x0) {
            click_cell_object = (uint)(short)uVar5;
            click_context = click_context | 0x42;
            sVar4 = poVar16->tribe;
            goto joined_r0x0043726f;
          }
        }
        else if (ppVar7->state == 2) {
          click_context = click_context | 0x30;
          click_cell_object = (&game_state.cells[0].building)[uVar15 * 2] & 0x3ff;
          sVar4 = ppVar7->tribe;
joined_r0x0043726f:
          bVar8 = true;
          if (sVar4 == player_tribe) {
            bVar8 = true;
            click_context = click_context | 0x80;
          }
        }
        cVar11 = challenged_footprint(ppVar7,player_tribe);
        if (cVar11 != '\0') {
          click_context = click_context | 0x10000;
        }
      }
      else {
        bVar8 = true;
        click_context = uVar10 | 0x11;
        if (ppVar7->model == 0x12) {
          click_context = uVar10 | 0x80011;
        }
        click_cell_object = uVar18;
        if (ppVar7->model == 0x13) {
          click_context = click_context | 0x200000;
        }
      }
    }
  }
  else {
    bVar8 = true;
    click_cell_object = (&game_state.cells[0].building)[uVar15 * 2] & 0x3ff;
    click_context = uVar10 | 3;
    if (((T_person *)object_by_id[click_cell_object])->tribe == player_tribe) {
      click_context = uVar10 | 0x83;
    }
    cVar11 = challenged_footprint((T_person *)object_by_id[click_cell_object],player_tribe);
    if (cVar11 != '\0') {
      click_context = click_context | 0x10000;
    }
  }
  if ((!bVar8) && (uVar5 = (&game_state.cells[0].first_object)[uVar15 * 2], uVar5 != 0)) {
    for (ppVar7 = (T_person *)object_by_id[(short)uVar5]; ppVar7 != (T_person *)0x0;
        ppVar7 = (T_person *)object_by_id[ppVar7->cell_next]) {
      if (ppVar7->class == 1) {
        if (((ppVar7->tribe != -1) && (player_tribe != ppVar7->tribe)) &&
           ((iVar14 = spy_shows_tribe(ppVar7,(int)player_tribe), iVar14 == 0 && (ppVar7->speed == 0)
            ))) {
          click_context = click_context | 0x100;
        }
      }
      else if (ppVar7->class == 5) {
        bVar3 = ppVar7->model;
        if ((unit_type_array_scenery[bVar3].flags & 4) == 0) {
          if ((bVar3 == 0xe) && (*(char *)((int)&ppVar7->idle_turns + 1) == '\x01')) {
            click_cell_object = (uint)ppVar7->id;
            click_context = click_context | 0x200;
          }
          else if (bVar3 == 9) {
            local_12 = CONCAT11((char)(ppVar7->y >> 8),(char)(ppVar7->x >> 8));
            for (poVar16 = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 2]];
                poVar16 != (T_object *)0x0; poVar16 = object_by_id[poVar16->cell_next]) {
              if (((poVar16->class == 6) && (poVar16->model == 6)) &&
                 ((poVar16->field_0x6d & 1) != 0)) {
                click_cell_object = (uint)ppVar7->id;
                click_context = click_context | 0x800;
              }
            }
          }
        }
        else {
          click_cell_object = (uint)ppVar7->id;
          click_context = click_context | 0x18;
        }
      }
    }
  }
  uVar5 = (&game_state.cells[0].first_object)[uVar15 * 2];
  if (uVar5 != 0) {
    for (poVar16 = object_by_id[(short)uVar5]; poVar16 != (T_object *)0x0;
        poVar16 = object_by_id[poVar16->cell_next]) {
      if ((poVar16->class == 10) && (poVar16->model == 0x10)) {
        click_cell_object = (uint)poVar16->id;
        click_context = click_context | 0x801000;
      }
    }
  }
LAB_004374d5:
  if (uVar13 != 0) {
    poVar16 = object_by_id[uVar13];
    if (poVar16->class == 5) {
      if ((unit_type_array_scenery[poVar16->model].flags & 4) != 0) {
        click_context = click_context | 8;
        click_pointed_object = uVar13;
      }
    }
    else if ((poVar16->class == 4) && (cVar11 = vehicle_boardable(poVar16), cVar11 != '\0')) {
      click_cell_object = (uint)poVar16->id;
      click_context = click_context | 0x410;
    }
  }
  uVar18 = click_context;
  if (uVar17 != 0) {
    poVar16 = object_by_id[uVar17];
    bVar3 = poVar16->class;
    if (bVar3 == 1) {
      sVar4 = poVar16->tribe;
      if ((sVar4 == -1) || (player_tribe == sVar4)) {
        if ((poVar16->model == 7) && (player_tribe == sVar4)) {
          click_context = click_context | 0x40000;
          click_pointed_object = uVar17;
        }
      }
      else {
        click_context = click_context | 4;
        if ((((PART(held_input_flags,1,1) & 4) != 0) || (poVar16->model == 7)) ||
           (click_pointed_object = uVar17, poVar16->model == 4)) {
          click_context = uVar18 | 0x1000004;
          click_pointed_object = uVar17;
        }
      }
    }
    else if (bVar3 == 5) {
      if ((unit_type_array_scenery[poVar16->model].flags & 4) != 0) {
        click_context = click_context | 8;
        click_pointed_object = uVar17;
      }
    }
    else if (((bVar3 == 6) && (poVar16->model == 2)) &&
            (cVar11 = object_outside_building(poVar16), cVar11 != '\0')) {
      click_context = click_context | 0x20000;
      click_pointed_object = uVar17;
    }
  }
  if (DAT_005cae80 != -1) {
    click_context = click_context | 0x2000;
    DAT_00895e9c = '\x01';
  }
  if (DAT_005cae74 != '\0') {
    click_context = click_context | 0x400000;
    DAT_00895e9c = '\x01';
  }
  if ((DAT_00895e8e != local_10) || (click_context != uVar9)) {
    DAT_00895e9c = '\x01';
  }
  DAT_00895e8e = local_10;
  if ((DAT_00895e9c != '\0') && (param_1 != '\0')) {
    game_state.tribes[iVar12].selected_models = 0;
    uVar18 = game_state.tribes[iVar12].flags;
    game_state.tribes[iVar12].flags = uVar18 | 4;
    game_state.tribes[iVar12].flags = uVar18 & 0xffffffbf | 4;
    for (ppVar7 = game_state.tribes[iVar12].people; ppVar7 != (T_person *)0x0;
        ppVar7 = (T_person *)ppVar7->next_in_list) {
      if ((ppVar7->selection_flags & 0x80) != 0) {
        pbVar1 = &game_state.tribes[iVar12].selected_models;
        *pbVar1 = *pbVar1 | '\x01' << (ppVar7->model & 0x1f);
        if ((ppVar7->flags4 & 0x800) == 0) {
          puVar2 = &game_state.tribes[iVar12].flags;
          *puVar2 = *puVar2 & 0xfffffffb;
        }
        if (ppVar7->vehicle == 0) {
          bVar8 = false;
          iVar14 = 0;
          puVar19 = ppVar7->orders;
          do {
            uVar5 = *puVar19;
            if (uVar5 != 0) {
              if (((game_state.orders + uVar5 != (T_order *)0x0) &&
                  ((game_state.orders[uVar5].flags & 1) == 0)) &&
                 (game_state.orders[uVar5].command == 0x16)) {
                bVar8 = true;
                break;
              }
            }
            puVar19 = puVar19 + 1;
            iVar14 = iVar14 + 1;
          } while (iVar14 < 8);
          if (!bVar8) goto LAB_00437706;
        }
        puVar2 = &game_state.tribes[iVar12].flags;
        *puVar2 = *puVar2 | 0x40;
      }
LAB_00437706:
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
  DAT_00895e98 = order_cursor_picture();
  return;
}
