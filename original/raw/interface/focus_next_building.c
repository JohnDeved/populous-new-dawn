#include "../original.h"

// 0040abe0
/* Right click on a building button: move the view to the next own building of that model, nearest
   first. Model 17 goes through guard posts */

void focus_next_building(byte param_1)

{
  T_building *pbVar1;
  T_building *pbVar2;
  T_object *poVar3;
  bool bVar4;
  T_object *poVar5;
  uint uVar6;
  int iVar7;
  T_building *pbVar8;
  T_object *poVar9;
  uint uVar10;
  int iVar11;
  T_object *poVar12;
  ushort uStack_a;
  struct __attribute__((packed)) { ushort uStack_8; ushort uStack_6; T_building * pbStack_4; } frame_8;

  uVar10 = (uint)param_1;
  uStack_a = *(ushort *)(uVar10 * 2 + 0x5f0828);
  if (param_1 == 0x11) {
    if (uStack_a == 0) {
      poVar9 = (T_object *)CONCAT22(frame_8.uStack_6,frame_8.uStack_8);
LAB_0040ae80:
      uStack_a = 0;
    }
    else {
      poVar3 = object_by_id[uStack_a];
      poVar9 = (T_object *)0x0;
      if (((poVar3->flags2 & 1) == 0) && (poVar3->class != 0)) {
        poVar9 = poVar3;
      }
      if ((((poVar9 == (T_object *)0x0) || (poVar9->tribe != player_tribe)) || (poVar9->class != 10))
         || (poVar9->model != 0x10)) goto LAB_0040ae80;
    }
    poVar3 = secondary_objects_active;
    if (uStack_a == 0) {
      iVar11 = 0xfffffff;
      frame_8.uStack_8 = game_state.tribes[player_tribe].camera_x;
      frame_8.uStack_6 = game_state.tribes[player_tribe].camera_y;
      poVar9 = secondary_objects_active;
      while ((poVar9 != (T_object *)0x0 && (uStack_a == 0))) {
        if (((poVar9->class == 10) &&
            ((poVar9->model == 0x10 && (*(short *)&poVar9->field_0x70 != 0)))) &&
           (iVar7 = calc_distance_toroidal((short *)&frame_8.uStack_8,(short *)&poVar9->x), iVar7 < iVar11))
        {
          uStack_a = poVar9->id;
          iVar11 = iVar7;
        }
        poVar9 = poVar9->next;
      }
    }
    else {
      for (; (poVar3 != (T_object *)0x0 && (poVar3 != poVar9)); poVar3 = poVar3->next) {
      }
      poVar3 = poVar3->next;
      poVar12 = (T_object *)0x0;
      while ((poVar5 = secondary_objects_active, poVar3 != (T_object *)0x0 &&
             (poVar12 == (T_object *)0x0))) {
        if ((poVar3->class == 10) && (poVar3->model == 0x10)) {
          poVar12 = poVar3;
        }
        poVar3 = poVar3->next;
      }
      for (; (poVar5 != (T_object *)0x0 && (poVar5 != poVar9)); poVar5 = poVar5->next) {
        if (poVar12 != (T_object *)0x0) goto LAB_0040af08;
        if ((poVar5->class == 10) && (poVar5->model == 0x10)) {
          poVar12 = poVar5;
        }
      }
      if (poVar12 != (T_object *)0x0) {
LAB_0040af08:
        uStack_a = poVar12->id;
      }
    }
    goto LAB_0040af91;
  }
  if (uStack_a == 0) {
    pbVar8 = (T_building *)CONCAT22(frame_8.uStack_6,frame_8.uStack_8);
LAB_0040ac42:
    uStack_a = 0;
  }
  else {
    pbVar1 = (T_building *)object_by_id[uStack_a];
    pbVar8 = (T_building *)0x0;
    if (((pbVar1->flags2 & 1) == 0) && (pbVar1->class != 0)) {
      pbVar8 = pbVar1;
    }
    if (((pbVar8 == (T_building *)0x0) || (pbVar8->tribe != player_tribe)) || (pbVar8->class != 2))
    goto LAB_0040ac42;
  }
  if (uStack_a != 0) {
    bVar4 = false;
    if (uVar10 != 0) {
      uVar6 = uVar10;
      do {
        if (uVar6 == pbVar8->model) {
          bVar4 = true;
          break;
        }
        uVar6 = (uint)unit_type_array_building[uVar6].next_hut;
      } while (uVar6 != 0);
    }
    if (!bVar4) {
      uStack_a = 0;
    }
    if (uStack_a != 0) {
      pbVar2 = game_state.tribes[player_tribe].buildings;
      for (pbVar1 = pbVar2; (pbVar1 != (T_building *)0x0 && (pbVar1 != pbVar8));
          pbVar1 = (T_building *)pbVar1->next_in_list) {
      }
      frame_8.pbStack_4 = (T_building *)0x0;
      pbVar1 = (T_building *)pbVar1->next_in_list;
      while ((pbVar1 != (T_building *)0x0 && (frame_8.pbStack_4 == (T_building *)0x0))) {
        frame_8.uStack_8 = 0;
        if (uVar10 != 0) {
          uVar6 = uVar10;
          do {
            if (uVar6 == pbVar1->model) {
              frame_8.uStack_8 = 1;
              break;
            }
            uVar6 = (uint)unit_type_array_building[uVar6].next_hut;
          } while (uVar6 != 0);
        }
        frame_8.uStack_6 = 0;
        if (frame_8.uStack_8 != 0) {
          frame_8.pbStack_4 = pbVar1;
        }
        pbVar1 = (T_building *)pbVar1->next_in_list;
      }
      for (; (pbVar2 != (T_building *)0x0 && (pbVar2 != pbVar8));
          pbVar2 = (T_building *)pbVar2->next_in_list) {
        if (frame_8.pbStack_4 != (T_building *)0x0) goto LAB_0040ad71;
        bVar4 = false;
        if (uVar10 != 0) {
          uVar6 = uVar10;
          do {
            if (uVar6 == pbVar2->model) {
              bVar4 = true;
              break;
            }
            uVar6 = (uint)unit_type_array_building[uVar6].next_hut;
          } while (uVar6 != 0);
        }
        if (bVar4) {
          frame_8.pbStack_4 = pbVar2;
        }
      }
      if (frame_8.pbStack_4 != (T_building *)0x0) {
LAB_0040ad71:
        uStack_a = frame_8.pbStack_4->id;
      }
      goto LAB_0040af91;
    }
  }
  iVar7 = (int)player_tribe;
  iVar11 = 0xfffffff;
  frame_8.pbStack_4 = (T_building *)0x0;
  frame_8.uStack_8 = game_state.tribes[iVar7].camera_x;
  frame_8.uStack_6 = game_state.tribes[iVar7].camera_y;
  for (pbVar8 = game_state.tribes[iVar7].buildings; pbVar8 != (T_building *)0x0;
      pbVar8 = (T_building *)pbVar8->next_in_list) {
    bVar4 = false;
    if (uVar10 != 0) {
      uVar6 = uVar10;
      do {
        if (pbVar8->model == uVar6) {
          bVar4 = true;
          break;
        }
        uVar6 = (uint)unit_type_array_building[uVar6].next_hut;
      } while (uVar6 != 0);
    }
    if ((bVar4) &&
       (iVar7 = calc_distance_toroidal((short *)&frame_8.uStack_8,(short *)&pbVar8->x), iVar7 < iVar11)) {
      iVar11 = iVar7;
      frame_8.pbStack_4 = pbVar8;
    }
  }
  if (frame_8.pbStack_4 != (T_building *)0x0) {
    uStack_a = frame_8.pbStack_4->id;
  }
LAB_0040af91:
  *(ushort *)(uVar10 * 2 + 0x5f0828) = uStack_a;
  if (uStack_a != 0) {
    poVar9 = object_by_id[(short)uStack_a];
    request_camera_focus(&poVar9->x,0xffffffff,0);
    open_held_info_panel(poVar9,0);
  }
  return;
}
