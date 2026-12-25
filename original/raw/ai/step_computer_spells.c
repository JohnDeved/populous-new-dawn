#include "../original.h"

// 004d0860
/* WARNING: Removing unreachable block (ram,0x004d0d00) */
/* WARNING: Removing unreachable block (ram,0x004d0b70) */
/* Scan for spell targets and cast */

void step_computer_spells(T_tribe *tribe)

{
  T_building *object;
  T_person *person;
  bool bVar1;
  bool bVar2;
  byte bVar3;
  char cVar4;
  byte bVar5;
  ushort uVar6;
  int iVar7;
  T_object *poVar8;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  undefined3 extraout_var_01;
  byte *pbVar9;
  undefined3 extraout_var_02;
  undefined3 extraout_var_03;
  undefined3 extraout_var_04;
  undefined3 extraout_var_05;
  ushort *puVar10;
  ushort *puVar11;
  struct __attribute__((packed)) { ushort local_28; byte bStack_26; byte bStack_25; byte local_24; byte bStack_23; byte bStack_22; byte bStack_21; byte local_20; byte bStack_1f; byte bStack_1e; byte bStack_1d; byte local_1c; byte bStack_1b; byte bStack_1a; byte bStack_19; ushort local_18; ushort uStack_16; undefined4 local_14; T_object * local_10; short local_c; undefined2 local_a; int local_8; int local_4; } frame_28;

  frame_28.local_10 = tribe_get_shaman(tribe);
  if (frame_28.local_10 == (T_object *)0x0) {
    tribe->spell_search_index = 0;
    tribe->field_0x53a = 0;
    tribe->spell_target_cells[0] = 0;
    tribe->spell_target_cells[1] = 0;
    tribe->spell_target_cells[2] = 0;
    tribe->spell_target_cells[3] = 0;
    return;
  }
  frame_28.local_14 = (uint)game_state.computer_attributes[tribe->index][0x20];
  if ((frame_28.local_14 != 0) && (frame_28.local_14 = frame_28.local_14 * 4, spell_table[2].cost + 50000 < tribe->mana)) {
    if ((frame_28.local_10->state == 0x19) || (frame_28.local_10->state == 0x1d)) {
      iVar7 = can_shaman_cast(frame_28.local_10);
      if (((iVar7 != 0) && ((game_state.turn & frame_28.local_14 - 1) == 0)) &&
         (iVar7 = computer_spell_allowed(frame_28.local_10,2), iVar7 != 0)) {
        frame_28.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_28.local_14) + 1))->v,(char)(frame_28.local_10->x >> 8)) & 0xfffffffe;
        frame_28.local_14 = CONCAT22(PART(frame_28.local_14,2,2),CONCAT11((char)(frame_28.local_10->y >> 8),(undefined1)frame_28.local_14))
                   & 0xfffffeff;
        cast_computer_spell(tribe,2,(ushort)frame_28.local_14);
        return;
      }
    }
    else if ((((tribe->computer_flags & 0x2000) != 0) && ((tribe->computer_flags & 0x1000) != 0)) &&
            (iVar7 = can_shaman_cast(frame_28.local_10), iVar7 != 0)) {
      tribe->computer_flags = tribe->computer_flags & 0xffffefff;
      frame_28.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_28.local_14) + 1))->v,(char)(frame_28.local_10->x >> 8)) & 0xfffffffe;
      frame_28.local_14 = CONCAT22(PART(frame_28.local_14,2,2),CONCAT11((char)(frame_28.local_10->y >> 8),(undefined1)frame_28.local_14)) &
                 0xfffffeff;
      iVar7 = choose_spell_target(tribe,2,frame_28.local_14,&frame_28.local_28,0);
      if (((iVar7 != 0) &&
          (iVar7 = computer_spell_in_range
                             (frame_28.local_10,CONCAT13(frame_28.bStack_25,CONCAT12(frame_28.bStack_26,frame_28.local_28)),2),
          iVar7 != 0)) && (iVar7 = computer_spell_allowed(frame_28.local_10,2), iVar7 != 0)) {
        cast_computer_spell(tribe,2,frame_28.local_28);
        return;
      }
    }
  }
  if ((((((((tribe->computer_flags & 0x4000) != 0) &&
          (frame_28.local_14 = (uint)game_state.computer_attributes[tribe->index][0x20], frame_28.local_14 != 0)) &&
         (iVar7 = can_shaman_cast(frame_28.local_10), iVar7 != 0)) &&
        (((frame_28.local_14 * 4 - 1 & (int)tribe->index + game_state.turn) == 0 &&
         (iVar7 = computer_spell_allowed(frame_28.local_10,3), iVar7 != 0)))) &&
       (poVar8 = tribe_get_shaman(game_state.tribes + tribe->spell_target_tribe),
       poVar8 != (T_object *)0x0)) &&
      ((bVar3 = is_ally(tribe,poVar8->tribe), CONCAT31(extraout_var,bVar3) == 0 &&
       ((poVar8->flags2 & 0x82007) == 0)))) &&
     (((poVar8->flags4 & 0x400) == 0 &&
      ((cVar4 = spell_payment_type(3,(int)tribe->index), CONCAT31(extraout_var_00,cVar4) == 3 ||
       (spell_table[3].cost <= tribe->mana)))))) {
    frame_28.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_28.local_14) + 1))->v,(char)(poVar8->x >> 8)) & 0xfffffffe;
    frame_28.local_14 = CONCAT22(PART(frame_28.local_14,2,2),CONCAT11((char)(poVar8->y >> 8),(undefined1)frame_28.local_14)) &
               0xfffffeff;
    iVar7 = computer_spell_in_range(frame_28.local_10,frame_28.local_14,3);
    if (iVar7 != 0) {
      frame_28.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_28.local_14) + 1))->v,(char)(poVar8->x >> 8)) & 0xfffffffe;
      frame_28.local_14 = CONCAT22(PART(frame_28.local_14,2,2),CONCAT11((char)(poVar8->y >> 8),(undefined1)frame_28.local_14)) &
                 0xfffffeff;
      cast_computer_spell(tribe,3,(ushort)frame_28.local_14);
      return;
    }
  }
  if (((((tribe->computer_flags & 0x8000) != 0) &&
       (frame_28.local_14 = (uint)game_state.computer_attributes[tribe->index][0x20], frame_28.local_14 != 0)) &&
      (iVar7 = can_shaman_cast(frame_28.local_10), iVar7 != 0)) &&
     ((((frame_28.local_14 * 4 - 1 & (int)tribe->index + frame_28.local_14 * 2 + game_state.turn) == 0 &&
       (iVar7 = computer_spell_allowed(frame_28.local_10,3), iVar7 != 0)) &&
      ((cVar4 = spell_payment_type(3,(int)tribe->index), CONCAT31(extraout_var_01,cVar4) == 3 ||
       (spell_table[3].cost <= tribe->mana)))))) {
    for (object = game_state.tribes[tribe->spell_target_tribe].buildings; object != (T_building *)0x0;
        object = (T_building *)object->next_in_list) {
      if (((object->state == 2) && (object->inside != 0)) &&
         (((object->model == 4 && (object_by_id[(short)object->occupants[0]] != (T_object *)0x0)) &&
          ((bVar3 = object_by_id[(short)object->occupants[0]]->model, bVar3 == 6 || (bVar3 == 4)))))
         ) {
        building_inside_point(object,&frame_28.local_c);
        frame_28.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_28.local_14) + 1))->v,(char)((ushort)frame_28.local_c >> 8)) & 0xfffffffe;
        frame_28.local_14 = CONCAT22(PART(frame_28.local_14,2,2),
                            CONCAT11((char)((ushort)frame_28.local_a >> 8),(undefined1)frame_28.local_14)) &
                   0xfffffeff;
        iVar7 = computer_spell_in_range(frame_28.local_10,frame_28.local_14,3);
        if (iVar7 != 0) {
          frame_28.local_14 = CONCAT31(((B3 *)((uint8_t *)&(frame_28.local_14) + 1))->v,(char)((ushort)frame_28.local_c >> 8)) & 0xfffffffe;
          frame_28.local_14 = CONCAT22(PART(frame_28.local_14,2,2),
                              CONCAT11((char)((ushort)frame_28.local_a >> 8),(undefined1)frame_28.local_14)) &
                     0xfffffeff;
          cast_computer_spell(tribe,3,(ushort)frame_28.local_14);
          return;
        }
      }
    }
  }
  uVar6 = 0;
  update_spell_entry_ranges(tribe);
  pbVar9 = tribe->spell_entries + 9;
  iVar7 = 8;
  do {
    if (uVar6 < *pbVar9) {
      uVar6 = (ushort)*pbVar9;
    }
    pbVar9 = pbVar9 + 0xc;
    iVar7 = iVar7 + -1;
  } while (iVar7 != 0);
  if (uVar6 == 0) {
    tribe->spell_search_index = 0;
    tribe->field_0x53a = 0;
    tribe->spell_target_cells[0] = 0;
    tribe->spell_target_cells[1] = 0;
    tribe->spell_target_cells[2] = 0;
    tribe->spell_target_cells[3] = 0;
  }
  else {
    uVar6 = (uVar6 + 1) * uVar6 * 4 - 1;
    tribe->spell_search_limit = uVar6;
    if (uVar6 < tribe->spell_search_index) {
      tribe->spell_search_index = 0;
    }
    frame_28.bStack_26 = (byte)(frame_28.local_10->x >> 8) & 0xfe;
    frame_28.bStack_25 = (byte)(frame_28.local_10->y >> 8) & 0xfe;
    if (tribe->field_0x53a == '\0') {
      frame_28.local_14 = 0x50;
      do {
        bVar1 = true;
        frame_28.uStack_16 = spiral_cell(CONCAT13(frame_28.bStack_23,CONCAT12(frame_28.local_24,CONCAT11(frame_28.bStack_25,frame_28.bStack_26)))
                                ,tribe->spell_search_index,0);
        tribe->spell_search_index = tribe->spell_search_index + 1;
        person = (T_person *)
                 object_by_id
                 [(short)(&game_state.cells[0].first_object)
                         [((frame_28.uStack_16 & 0xfe) * 2 | frame_28.uStack_16 & 0xfe00) * 2]];
        while ((person != (T_person *)0x0 && (bVar1))) {
          if (((person->class == 1) &&
              (((person->model != 1 && (tribe->index != person->tribe)) &&
               (bVar3 = is_ally(tribe,person->tribe), CONCAT31(extraout_var_02,bVar3) == 0)))) &&
             (((person->flags4 & 0x1000) == 0 &&
              (iVar7 = spy_shows_tribe(person,(int)tribe->index), iVar7 == 0)))) {
            frame_28.local_18 = frame_28.uStack_16;
            if (frame_28.uStack_16 == 0) {
              frame_28.local_18 = 1;
            }
            frame_28.local_4 = 0;
            frame_28.local_8 = 0;
            puVar11 = tribe->spell_target_cells;
            puVar10 = puVar11;
            do {
              if ((*puVar10 != 0) &&
                 (iVar7 = cells_near(*puVar10,CONCAT22(frame_28.uStack_16,frame_28.local_18),3), iVar7 != 0)) {
                frame_28.local_4 = 1;
                break;
              }
              puVar10 = puVar10 + 1;
              frame_28.local_8 = frame_28.local_8 + 1;
            } while (frame_28.local_8 < 4);
            if (frame_28.local_4 == 0) {
              iVar7 = 4;
              do {
                if (*puVar11 == 0) {
                  *puVar11 = frame_28.local_18;
                }
                puVar11 = puVar11 + 1;
                iVar7 = iVar7 + -1;
              } while (iVar7 != 0);
            }
            bVar1 = false;
            if ((person->model == 4) && ((person->assignment & 0x40) != 0)) {
              bVar2 = false;
              iVar7 = can_shaman_cast(frame_28.local_10);
              if (iVar7 != 0) {
                cVar4 = spell_payment_type(2,(int)tribe->index);
                if (((CONCAT31(extraout_var_03,cVar4) != 0) && (spell_table[2].cost <= tribe->mana))
                   && (iVar7 = computer_spell_allowed(frame_28.local_10,2), iVar7 != 0)) {
                  bVar3 = (byte)(person->x >> 8);
                  frame_28.local_24 = bVar3 & 0xfe;
                  bVar5 = (byte)(person->y >> 8);
                  frame_28.bStack_23 = bVar5 & 0xfe;
                  iVar7 = computer_spell_in_range
                                    (frame_28.local_10,CONCAT13(frame_28.bStack_21,
                                                       CONCAT12(frame_28.bStack_22,CONCAT11(bVar5,bVar3))) &
                                              0xfffffefe,2);
                  if (iVar7 != 0) {
                    bVar3 = (byte)(person->x >> 8);
                    frame_28.bStack_22 = bVar3 & 0xfe;
                    bVar5 = (byte)(person->y >> 8);
                    frame_28.bStack_21 = bVar5 & 0xfe;
                    bVar2 = true;
                    cast_computer_spell(tribe,2,CONCAT11(bVar5,bVar3) & 0xfefe);
                  }
                }
                if (!bVar2) {
                  cVar4 = spell_payment_type(5,(int)tribe->index);
                  if (((CONCAT31(extraout_var_04,cVar4) != 0) &&
                      (spell_table[5].cost <= tribe->mana)) &&
                     (iVar7 = computer_spell_allowed(frame_28.local_10,5), iVar7 != 0)) {
                    bVar3 = (byte)(person->x >> 8);
                    frame_28.local_20 = bVar3 & 0xfe;
                    bVar5 = (byte)(person->y >> 8);
                    frame_28.bStack_1f = bVar5 & 0xfe;
                    iVar7 = computer_spell_in_range
                                      (frame_28.local_10,CONCAT13(frame_28.bStack_1d,
                                                         CONCAT12(frame_28.bStack_1e,CONCAT11(bVar5,bVar3)))
                                                & 0xfffffefe,5);
                    if (iVar7 != 0) {
                      bVar3 = (byte)(person->x >> 8);
                      frame_28.bStack_1e = bVar3 & 0xfe;
                      bVar5 = (byte)(person->y >> 8);
                      frame_28.bStack_1d = bVar5 & 0xfe;
                      bVar2 = true;
                      cast_computer_spell(tribe,5,CONCAT11(bVar5,bVar3) & 0xfefe);
                    }
                  }
                  if (((!bVar2) &&
                      (cVar4 = spell_payment_type(3,(int)tribe->index),
                      CONCAT31(extraout_var_05,cVar4) != 0)) &&
                     ((spell_table[3].cost <= tribe->mana &&
                      (iVar7 = computer_spell_allowed(frame_28.local_10,3), iVar7 != 0)))) {
                    bVar3 = (byte)(person->x >> 8);
                    frame_28.local_1c = bVar3 & 0xfe;
                    bVar5 = (byte)(person->y >> 8);
                    frame_28.bStack_1b = bVar5 & 0xfe;
                    iVar7 = computer_spell_in_range
                                      (frame_28.local_10,CONCAT13(frame_28.bStack_19,
                                                         CONCAT12(frame_28.bStack_1a,CONCAT11(bVar5,bVar3)))
                                                & 0xfffffefe,3);
                    if (iVar7 != 0) {
                      bVar3 = (byte)(person->x >> 8);
                      frame_28.bStack_1a = bVar3 & 0xfe;
                      bVar5 = (byte)(person->y >> 8);
                      frame_28.bStack_19 = bVar5 & 0xfe;
                      cast_computer_spell(tribe,3,CONCAT11(bVar5,bVar3) & 0xfefe);
                    }
                  }
                }
              }
            }
          }
          person = (T_person *)object_by_id[person->cell_next];
        }
        frame_28.local_14 = frame_28.local_14 - 1;
      } while (frame_28.local_14 != 0);
    }
    iVar7 = can_shaman_cast(frame_28.local_10);
    if ((iVar7 != 0) && ((game_state.turn & 0xf) == 0)) {
      cast_at_target_cells(tribe,frame_28.local_10);
      return;
    }
  }
  return;
}
