#include "../original.h"

// 004deb40
/* Right click on a boat or balloon button: move the view to the next own vehicle with such a
   passenger */

void focus_next_vehicle(char param_1,char param_2)

{
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  int iVar4;
  T_object *poVar5;
  ushort *puVar6;
  uint uVar7;
  T_object *poVar8;
  uint uVar9;
  T_object *poVar10;
  ushort uStack_12;
  undefined1 uStack_10;
  undefined1 uStack_f;
  undefined2 uStack_e;
  T_object *poStack_c;
  int iStack_4;

  uVar7 = (uint)param_1;
  if ((unit_type_array_vehicle[uVar7].flags & 1) == 0) {
    iStack_4 = 0x899f67;
    poVar10 = boats;
  }
  else {
    iStack_4 = 0x899f79;
    poVar10 = balloons;
  }
  poStack_c = (T_object *)0x0;
  uVar9 = (uint)param_2;
  uStack_12 = *(ushort *)(iStack_4 + uVar9 * 2);
  if (((uStack_12 != 0) && (poVar5 = object_by_id[uStack_12], (poVar5->flags2 & 1) == 0)) &&
     (poVar5->class != 0)) {
    poStack_c = poVar5;
  }
  if (((poStack_c == (T_object *)0x0) || (poStack_c->class != 4)) ||
     ((poStack_c->model != uVar7 || (poStack_c->tribe != player_tribe)))) {
LAB_004decb3:
    uStack_12 = 0;
  }
  else {
    bVar2 = false;
    if (poStack_c->field_0x9e != '\0') {
      if (param_2 == '\0') {
        bVar2 = true;
      }
      else {
        iVar4 = 0;
        if (0 < unit_type_array_vehicle[poStack_c->model].seats) {
          puVar6 = (ushort *)&poStack_c->field_0x7a;
          do {
            if (bVar2) goto LAB_004dec77;
            poVar5 = (T_object *)0x0;
            if (((*puVar6 != 0) && (poVar8 = object_by_id[*puVar6], (poVar8->flags2 & 1) == 0)) &&
               (poVar8->class != 0)) {
              poVar5 = poVar8;
            }
            if ((poVar5 != (T_object *)0x0) && (poVar5->model == uVar9)) {
              bVar2 = true;
            }
            puVar6 = puVar6 + 1;
            iVar4 = iVar4 + 1;
          } while (iVar4 < unit_type_array_vehicle[poStack_c->model].seats);
        }
      }
    }
    if (!bVar2) goto LAB_004decb3;
LAB_004dec77:
    cVar3 = within_nearby_radius
                      (poStack_c,&game_state.tribes[player_tribe].camera_x,
                       game_state.tribes[player_tribe].flags & 0x80);
    if (cVar3 == '\0') goto LAB_004decb3;
  }
  poVar5 = poVar10;
  if (uStack_12 == 0) {
    iVar4 = nearest_crewed_vehicle((int)player_tribe,uVar7,uVar9,player_tribe * 0xc65 + 0x89d1ec,1);
    if (iVar4 == 0) goto LAB_004def09;
  }
  else {
    for (; (poVar5 != (T_object *)0x0 && (poVar5 != poStack_c)); poVar5 = poVar5->next_in_list) {
    }
    uStack_10 = 0;
    uStack_f = 0;
    uStack_e = 0;
    poVar5 = poVar5->next_in_list;
    while ((poVar5 != (T_object *)0x0 && (CONCAT22(uStack_e,CONCAT11(uStack_f,uStack_10)) == 0))) {
      if (poVar5->tribe == player_tribe) {
        bVar2 = false;
        if (poVar5->field_0x9e != '\0') {
          if (param_2 == '\0') {
            bVar2 = true;
          }
          else {
            iVar4 = 0;
            if (0 < unit_type_array_vehicle[poVar5->model].seats) {
              puVar6 = (ushort *)&poVar5->field_0x7a;
              do {
                if (bVar2) goto LAB_004ded90;
                poVar8 = (T_object *)0x0;
                if (((*puVar6 != 0) && (poVar1 = object_by_id[*puVar6], (poVar1->flags2 & 1) == 0))
                   && (poVar1->class != 0)) {
                  poVar8 = poVar1;
                }
                if ((poVar8 != (T_object *)0x0) && (poVar8->model == uVar9)) {
                  bVar2 = true;
                }
                puVar6 = puVar6 + 1;
                iVar4 = iVar4 + 1;
              } while (iVar4 < unit_type_array_vehicle[poVar5->model].seats);
            }
          }
        }
        if (bVar2) {
LAB_004ded90:
          cVar3 = within_nearby_radius
                            (poVar5,&game_state.tribes[player_tribe].camera_x,
                             game_state.tribes[player_tribe].flags & 0x80);
          if (cVar3 != '\0') {
            uStack_10 = SUB41(poVar5,0);
            uStack_f = (undefined1)((uint)poVar5 >> 8);
            uStack_e = (undefined2)((uint)poVar5 >> 0x10);
          }
        }
      }
      poVar5 = poVar5->next_in_list;
    }
    for (; (poVar10 != (T_object *)0x0 && (poVar10 != poStack_c)); poVar10 = poVar10->next_in_list) {
      if (CONCAT22(uStack_e,CONCAT11(uStack_f,uStack_10)) != 0) goto LAB_004deecc;
      if (poVar10->tribe == player_tribe) {
        bVar2 = false;
        if (poVar10->field_0x9e != '\0') {
          if (param_2 == '\0') {
            bVar2 = true;
          }
          else {
            iVar4 = 0;
            if (0 < unit_type_array_vehicle[poVar10->model].seats) {
              puVar6 = (ushort *)&poVar10->field_0x7a;
              do {
                if (bVar2) goto LAB_004dee7d;
                poVar5 = (T_object *)0x0;
                if (((*puVar6 != 0) && (poVar8 = object_by_id[*puVar6], (poVar8->flags2 & 1) == 0))
                   && (poVar8->class != 0)) {
                  poVar5 = poVar8;
                }
                if ((poVar5 != (T_object *)0x0) && (poVar5->model == uVar9)) {
                  bVar2 = true;
                }
                puVar6 = puVar6 + 1;
                iVar4 = iVar4 + 1;
              } while (iVar4 < unit_type_array_vehicle[poVar10->model].seats);
            }
          }
        }
        if (bVar2) {
LAB_004dee7d:
          cVar3 = within_nearby_radius
                            (poVar10,&game_state.tribes[player_tribe].camera_x,
                             game_state.tribes[player_tribe].flags & 0x80);
          if (cVar3 != '\0') {
            uStack_10 = SUB41(poVar10,0);
            uStack_f = (undefined1)((uint)poVar10 >> 8);
            uStack_e = (undefined2)((uint)poVar10 >> 0x10);
          }
        }
      }
    }
    if (CONCAT22(uStack_e,CONCAT11(uStack_f,uStack_10)) == 0) goto LAB_004def09;
LAB_004deecc:
    iVar4 = CONCAT22(uStack_e,CONCAT11(uStack_f,uStack_10));
  }
  uStack_12 = *(ushort *)(iVar4 + 0x24);
LAB_004def09:
  *(ushort *)(iStack_4 + uVar9 * 2) = uStack_12;
  if (uStack_12 != 0) {
    poVar10 = object_by_id[(short)uStack_12];
    request_camera_focus(&poVar10->x,0xffffffff,0);
    open_held_info_panel(poVar10,0);
  }
  return;
}
