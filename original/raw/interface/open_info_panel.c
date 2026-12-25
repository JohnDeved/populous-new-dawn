#include "../original.h"

// 00504060
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Open or reuse the info panel of an object */

char open_info_panel(T_building *building,ushort *param_2)

{
  byte bVar1;
  byte bVar2;
  ushort uVar3;
  T_object *poVar4;
  bool bVar5;
  char cVar6;
  undefined2 uVar7;
  int iVar8;
  uint uVar9;
  T_info_panel *piVar10;
  T_object *poVar11;
  T_info_panel *piVar12;
  char local_11;
  int local_10;

  uVar9 = game_state.random;
  uVar3 = building->id;
  local_11 = '\0';
  local_10 = 0;
  iVar8 = window_is_open(2);
  if ((iVar8 == 0) && (((byte)level_flags_1 & 0x20) == 0)) {
    piVar10 = info_panels;
    do {
      if ((piVar10->used != 0) && (piVar10->object == uVar3)) {
        local_11 = '\x01';
        break;
      }
      piVar10 = piVar10 + 1;
    } while (piVar10 < (T_info_panel *)&DAT_00897379);
    if (local_11 == '\0') {
      piVar10 = info_panels;
      bVar1 = building->class;
      do {
        if ((piVar10->used != 0) && (piVar10->phase < 2)) {
          poVar11 = (T_object *)0x0;
          if ((piVar10->object != 0) &&
             ((poVar4 = object_by_id[piVar10->object], (poVar4->flags2 & 1) == 0 &&
              (poVar4->class != 0)))) {
            poVar11 = poVar4;
          }
          if (poVar11 != (T_object *)0x0) {
            bVar5 = false;
            bVar2 = poVar11->class;
            if ((bVar2 == 7) && (bVar1 == 7)) {
              bVar5 = true;
            }
            if ((bVar2 == 1) && (bVar1 == 1)) {
              bVar5 = true;
            }
            if ((bVar2 == 4) && (bVar1 == 4)) {
              bVar5 = true;
            }
            if ((bVar2 == 10) && (bVar1 == 10)) {
              bVar5 = true;
            }
            if ((bVar2 == 9) && (bVar1 == 9)) {
              bVar5 = true;
            }
            if (((((bVar2 == 2) && (bVar1 == 2)) && ((poVar11->field_0x9c & 0x80) == 0)) &&
                (((building->building_flags & 0x80) == 0 && (poVar11->model != 0x12)))) &&
               (building->model != 0x12)) {
              bVar5 = true;
            }
            if (((bVar2 == 5) && (bVar1 == 5)) && ((poVar11->model != 9 && (building->model != 9))))
            {
              bVar5 = true;
            }
            if (bVar5) {
              piVar10->stay_frames = 0;
              piVar10->frames_left = 0;
            }
          }
        }
        piVar10 = piVar10 + 1;
      } while (piVar10 < (T_info_panel *)&DAT_00897379);
      piVar10 = info_panels;
LAB_005041cc:
      if (piVar10->used != 0) goto code_r0x005041d1;
      poVar11 = (T_object *)0x0;
      cVar6 = secondary_pool_has_room(10,3);
      if (cVar6 != '\0') {
        *(int *)creation_args_top = (int)&piVar10[-0xde95].field_0x3d / 0x9e;
        *(undefined4 *)&creation_args_top->field_0x4 = 0;
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        poVar11 = create_secondary_object(10,3,player_tribe,(T_position *)&building->x);
      }
      if (poVar11 != (T_object *)0x0) {
        piVar12 = piVar10;
        for (iVar8 = 0x27; iVar8 != 0; iVar8 = iVar8 + -1) {
          piVar12->used = 0;
          piVar12->phase = 0;
          piVar12->automatic = 0;
          piVar12->field_0x3 = 0;
          piVar12 = (T_info_panel *)&piVar12->field_0x4;
        }
        piVar12->used = 0;
        piVar12->phase = 0;
        info_panel_count = info_panel_count + 1;
        _DAT_00895fb7 = (undefined2)((int)&piVar10[-0xde95].field_0x3d / 0x9e);
        piVar10->used = 1;
        piVar10->object = uVar3;
        piVar10->panel_object = poVar11->id;
        piVar10->phase = -1;
        piVar10->open_frames = 3;
        piVar10->stay_frames = 0x14;
        piVar10->close_frames = 3;
        DAT_00895fae = DAT_00895fae + 1;
        if (0xd < DAT_00895fae) {
          DAT_00895fae = 1;
        }
        piVar10->field_0x17 = DAT_00895fae;
        piVar10->field_0x1f = DAT_00895fae;
        if (building != (T_building *)0x0) {
          bVar1 = building->class;
          if (bVar1 == 2) {
            start_tooltip_wait();
            piVar10->stay_frames = 0x10;
            if (((unit_type_array_building[building->model].flags & 0x20) != 0) &&
               (building->model != 4)) {
              game_state.tribes[0].flags = game_state.tribes[0].flags | 0x2000;
            }
          }
          else {
            if (bVar1 != 7) {
              if (bVar1 != 9) goto LAB_00504335;
              start_tooltip_wait();
            }
            piVar10->stay_frames = 0x10;
          }
LAB_00504335:
          if (draw_mode != 2) {
            piVar10->field_0x16 = 1;
            piVar10->field_0x1e = 1;
          }
          if (building->class == 2) {
            local_10 = find_building_attacker(building,(int)player_tribe);
          }
          switch(building->class) {
          case 1:
            *(ushort *)&piVar10->field_0x4 = (ushort)(uVar9 * 0x24a1 + 0x24df >> 0xd) & 0x1ff;
            break;
          case 2:
            if (local_10 != 0) {
              *(undefined2 *)&poVar11->field_0x6e = *(undefined2 *)(local_10 + 0x24);
            }
            break;
          case 5:
            uVar7 = sum_timber_in_cell((T_position *)&poVar11->x);
            *(undefined2 *)&poVar11->field_0x6a = uVar7;
            break;
          case 10:
            iVar8 = find_guard_for_cell((T_object *)building,player_tribe);
            if (iVar8 != 0) {
              *(undefined2 *)&poVar11->field_0x6c = *(undefined2 *)(iVar8 + 0x24);
            }
          }
          switch(building->class) {
          case 1:
            poVar11->field_0x70 = 2;
            break;
          case 2:
            uVar9 = (uint)building->model;
            if (uVar9 == 0x12) {
              poVar11->field_0x70 = 0xd;
            }
            else if (uVar9 == 0x13) {
              poVar11->field_0x70 = 0xe;
            }
            else if (local_10 == 0) {
              if (building->state == 1) {
                poVar11->field_0x70 = 8;
              }
              else if ((unit_type_array_building[uVar9].flags & 1) == 0) {
                if ((unit_type_array_building[uVar9].flags & 0x40) == 0) {
                  poVar11->field_0x70 = 7;
                  if (unit_type_array_building[uVar9].next_hut != 0) {
                    poVar11->field_0x71 = poVar11->field_0x71 | 1;
                  }
                  if ((unit_type_array_building[uVar9].flags & 0x400) != 0) {
                    poVar11->field_0x71 = poVar11->field_0x71 | 2;
                  }
                }
                else {
                  poVar11->field_0x70 = 6;
                }
              }
              else {
                poVar11->field_0x70 = 5;
              }
            }
            else {
              poVar11->field_0x70 = 0xb;
            }
            break;
          case 4:
            poVar11->field_0x70 = 9;
            vehicle_unload_ready((T_vehicle *)building,'\x01','\x01');
            break;
          case 5:
            if (building->model == 9) {
              poVar11->field_0x70 = 3;
            }
            else {
              poVar11->field_0x70 = 4;
            }
            break;
          case 7:
            poVar11->field_0x70 = 0xc;
            break;
          case 9:
            poVar11->field_0x70 = 1;
            break;
          case 10:
            poVar11->field_0x70 = 10;
          }
          draw_info_panel((int)piVar10,(T_object *)building,0,0,(ushort *)&piVar10->width,
                          &piVar10->height,'\x01','\0');
          panel_height_offset(piVar10,(T_object *)building);
        }
        if ((building->class == 1) && (game_state.portrait_person != building->id)) {
          PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
          PART(game_state,838940,1) = 0;
          game_state.portrait_person = building->id;
        }
        local_11 = '\x01';
      }
      goto LAB_00504514;
    }
LAB_0050451b:
    if (param_2 != (ushort *)0x0) {
      *param_2 = (ushort)((int)&piVar10[-0xde95].field_0x3d / 0x9e);
    }
  }
  return local_11;
code_r0x005041d1:
  piVar10 = piVar10 + 1;
  if (&info_panels[0x1f].field_0x9d < piVar10) {
LAB_00504514:
    if (local_11 == '\0') {
      return '\0';
    }
    goto LAB_0050451b;
  }
  goto LAB_005041cc;
}
