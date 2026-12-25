#include "../original.h"

// 004449d0
/* Select people and vehicle crews inside a rotated box */

void select_people_in_box(T_tribe *tribe,int param_2)

{
  sbyte sVar1;
  T_person *person;
  T_object *poVar2;
  T_person *ppVar3;
  bool bVar4;
  char cVar5;
  byte bVar6;
  int iVar7;
  int iVar8;
  T_person *ppVar9;
  T_person *ppVar10;
  int iVar11;
  T_object *poVar12;
  ushort *puVar13;
  undefined2 *puVar14;
  byte local_78;
  byte bStack_77;
  undefined2 local_76;
  ushort local_74;
  undefined4 local_70;
  T_person *local_68;
  struct __attribute__((packed)) { T_coords_xy local_58; T_person * local_54; T_line_wide local_50; T_line_wide local_40; T_line_wide_related local_30[3]; char tail[6]; } frame_58;

  sVar1 = tribe->index;
  local_68 = (T_person *)0x0;
  bVar4 = false;
  frame_58.local_58 = *(T_coords_xy *)(param_2 + 4);
  PART(frame_58.local_30[0],0,4) = *(uint *)(param_2 + 8);
  selection_box_corners
            (&frame_58.local_40,&frame_58.local_58,(PART(frame_58.local_30[0],0,4) & 0x3ff) * 2,
             ((PART(frame_58.local_30[0],0,4) & 0xffc00) >> 10) * 2,((uint)PART(frame_58.local_30[0],0,4) >> 0x14) << 3);
  selection_box_bounds(&frame_58.local_40,&frame_58.local_50,((ushort)*(undefined4 *)(param_2 + 8) & 0x3ff) * 2);
  unwrap_box_corners(&frame_58.local_40,frame_58.local_30);
  local_74 = CONCAT11(PART(frame_58.local_50.base_y,1,1),PART(frame_58.local_50.base_x,1,1)) & 0xfefe;
  local_76 = local_74;
  local_74 = CONCAT11(PART(frame_58.local_50.end_y,1,1),PART(frame_58.local_50.end_x,1,1)) & 0xfefe;
  local_78 = (byte)local_76;
  iVar7 = (local_74 & 0xff) - (uint)local_78;
  if (iVar7 < 0) {
    iVar7 = (uint)local_78 - (local_74 & 0xff);
  }
  if (0x80 < iVar7) {
    iVar7 = 0x100 - iVar7;
  }
  PART(local_70,1,1) = (byte)(local_74 >> 8);
  bStack_77 = (byte)(local_76 >> 8);
  iVar8 = (uint)PART(local_70,1,1) - (uint)bStack_77;
  if (iVar8 < 0) {
    iVar8 = (uint)bStack_77 - (uint)PART(local_70,1,1);
  }
  if (0x80 < iVar8) {
    iVar8 = 0x100 - iVar8;
  }
  for (iVar8 = iVar8 / 2 + 1; local_70 = iVar7 / 2 + 1, iVar8 != 0; iVar8 = iVar8 + -1) {
    for (; local_70 != 0; local_70 = local_70 + -1) {
      for (person = (T_person *)
                    object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_76 & 0xfe) * 2 | local_76 & 0xfe00) * 2]];
          person != (T_person *)0x0; person = (T_person *)object_by_id[person->cell_next]) {
        if ((((person->class == 1) && (person->tribe == sVar1)) &&
            (cVar5 = person_selectable(person,1), cVar5 != '\0')) &&
           ((cVar5 = person_in_completed_tower(person), cVar5 == '\0' &&
            (cVar5 = is_walking_into_building(person), cVar5 == '\0')))) {
          bVar6 = point_in_selection_box((T_position *)&person->x,frame_58.local_30);
          if (bVar6 != 0) {
            if ((!bVar4) && (bVar4 = true, *(char *)(param_2 + 0xc) != 'y')) {
              clear_staged_orders(tribe);
              for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
                  ppVar10 = (T_person *)ppVar10->next_in_list) {
                ppVar10->flags3 = ppVar10->flags3 & 0xffffff7f;
                ppVar10->selection_flags = ppVar10->selection_flags & 0x7f;
                if (ppVar10->vehicle != 0) {
                  poVar2 = object_by_id[ppVar10->vehicle];
                  poVar12 = (T_object *)0x0;
                  if (((poVar2->flags2 & 1) == 0) && (poVar2->class != 0)) {
                    poVar12 = poVar2;
                  }
                  if (((poVar12 != (T_object *)0x0) && (poVar12->field_0x9e != '\0')) &&
                     (iVar11 = (int)unit_type_array_vehicle[poVar12->model].seats, 0 < iVar11)) {
                    puVar13 = (ushort *)&poVar12->field_0x7a;
                    do {
                      ppVar9 = (T_person *)0x0;
                      if (((*puVar13 != 0) &&
                          (ppVar3 = (T_person *)object_by_id[*puVar13], (ppVar3->flags2 & 1) == 0)) &&
                         (ppVar3->class != 0)) {
                        ppVar9 = ppVar3;
                      }
                      if ((ppVar9 != (T_person *)0x0) && (ppVar10 != ppVar9)) {
                        mark_person_selected(ppVar9,0,0);
                      }
                      puVar13 = puVar13 + 1;
                      iVar11 = iVar11 + -1;
                    } while (iVar11 != 0);
                  }
                }
              }
            }
            mark_person_selected(person,1,0);
            if (person->vehicle != 0) {
              poVar2 = object_by_id[person->vehicle];
              poVar12 = (T_object *)0x0;
              if (((poVar2->flags2 & 1) == 0) && (poVar2->class != 0)) {
                poVar12 = poVar2;
              }
              if (((poVar12 != (T_object *)0x0) && (poVar12->field_0x9e != '\0')) &&
                 (iVar11 = (int)unit_type_array_vehicle[poVar12->model].seats, 0 < iVar11)) {
                puVar13 = (ushort *)&poVar12->field_0x7a;
                do {
                  ppVar10 = (T_person *)0x0;
                  if (((*puVar13 != 0) &&
                      (ppVar9 = (T_person *)object_by_id[*puVar13], (ppVar9->flags2 & 1) == 0)) &&
                     (ppVar9->class != 0)) {
                    ppVar10 = ppVar9;
                  }
                  if ((ppVar10 != (T_person *)0x0) && (ppVar10 != person)) {
                    mark_person_selected(ppVar10,1,0);
                  }
                  puVar13 = puVar13 + 1;
                  iVar11 = iVar11 + -1;
                } while (iVar11 != 0);
              }
            }
            local_68 = person;
            if (person->vehicle != 0) {
              select_transport_passengers
                        ((T_vehicle *)object_by_id[person->vehicle],'\x01',(T_person **)0x0);
            }
          }
        }
        else if (((person->class == 4) &&
                 ((person->tribe == sVar1 && (*(char *)((int)&person->fight + 1) != '\0')))) &&
                (bVar6 = point_in_selection_box((T_position *)&person->x,frame_58.local_30), bVar6 != 0)) {
          if ((!bVar4) && (bVar4 = true, *(char *)(param_2 + 0xc) != 'y')) {
            clear_staged_orders(tribe);
            for (ppVar10 = tribe->people; ppVar10 != (T_person *)0x0;
                ppVar10 = (T_person *)ppVar10->next_in_list) {
              mark_person_selected(ppVar10,0,0);
              if (ppVar10->vehicle != 0) {
                poVar2 = object_by_id[ppVar10->vehicle];
                poVar12 = (T_object *)0x0;
                if (((poVar2->flags2 & 1) == 0) && (poVar2->class != 0)) {
                  poVar12 = poVar2;
                }
                if ((poVar12 != (T_object *)0x0) && (poVar12->field_0x9e != '\0')) {
                  iVar11 = (int)*(char *)((uint)poVar12->model * 0x17 + 0x5a7940);
                  if (0 < iVar11) {
                    puVar14 = (undefined2 *)&poVar12->field_0x7a;
                    do {
                      ppVar9 = (T_person *)live_object(*puVar14);
                      if ((ppVar9 != (T_person *)0x0) && (ppVar10 != ppVar9)) {
                        mark_person_selected(ppVar9,0,0);
                      }
                      puVar14 = puVar14 + 1;
                      iVar11 = iVar11 + -1;
                    } while (iVar11 != 0);
                  }
                }
              }
            }
          }
          iVar11 = select_transport_passengers((T_vehicle *)person,'\x01',&frame_58.local_54);
          if (iVar11 != 0) {
            local_68 = frame_58.local_54;
          }
        }
      }
      local_76 = CONCAT11(PART(local_76,1,1),(char)local_76 + '\x02');
    }
    local_76 = CONCAT11(PART(local_76,1,1) + '\x02',local_78);
  }
  if (local_68 != (T_person *)0x0) {
    selection_voices(tribe,(T_object *)local_68,0);
  }
  set_pointer_tool(0,tribe);
  return;
}
