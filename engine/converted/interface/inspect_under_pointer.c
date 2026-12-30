#include "../original.h"

// 0047ae00
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Right click on a thing: info panel, spy discovery or a marker */

char inspect_under_pointer(char param_1,char param_2)

{
  T_object *poVar1;
  uint uVar2;
  T_building *pbVar3;
  bool bVar4;
  char cVar5;
  ushort uVar6;
  uint uVar7;
  int iVar8;
  T_building *pbVar9;
  T_object *poVar10;
  struct __attribute__((packed)) { ushort local_6; short local_4[2]; } place_6;

  cVar5 = '\0';
  if (param_1 == '\0') {
    if ((-1 < (short)DAT_0089ce51) &&
       (iVar8 = (int)(short)DAT_0089ce51, info_panels[iVar8].phase == 1)) {
      info_panels[iVar8].frames_left = info_panels[iVar8].stay_frames;
    }
    return '\0';
  }
  poVar10 = (T_object *)0x0;
  if (((hovered_person != 0) && (poVar1 = object_by_id[hovered_person], (poVar1->flags2 & 1) == 0))
     && (poVar1->class != 0)) {
    poVar10 = poVar1;
  }
  if (poVar10 != (T_object *)0x0) {
    cVar5 = inspect_object(poVar10,(uint)&place_6.local_6,param_2);
  }
  if (cVar5 == '\0') {
    poVar10 = (T_object *)0x0;
    if (((hovered_model != 0) && (poVar1 = object_by_id[hovered_model], (poVar1->flags2 & 1) == 0))
       && (poVar1->class != 0)) {
      poVar10 = poVar1;
    }
    if (poVar10 != (T_object *)0x0) {
      cVar5 = inspect_object(poVar10,(uint)&place_6.local_6,param_2);
    }
    if (cVar5 != '\0') goto LAB_0047b149;
    if ((pointer_target_flags & 1) != 0) {
      uVar7 = ((*(uint32_t *)&target_cell_x) & 0xfe) * 2 | (*(uint32_t *)&target_cell_x) & 0xfe00;
      uVar2 = (&game_state.cells[0].flags)[uVar7];
      if (((uVar2 & 0x400) == 0) ||
         ((uint)((&game_state.cells[0].site_and_towers)[uVar7 * 4] & 0xf) - (int)player_tribe != 1))
      {
        if ((uVar2 & 0x200) != 0) {
          pbVar9 = (T_building *)0x0;
          uVar6 = (&game_state.cells[0].building)[uVar7 * 2] & 0x3ff;
          if (((uVar6 != 0) && (pbVar3 = (T_building *)object_by_id[uVar6], (pbVar3->flags2 & 1) == 0)
              ) && (pbVar3->class != 0)) {
            pbVar9 = pbVar3;
          }
          if (pbVar9 != (T_building *)0x0) {
            iVar8 = find_building_attacker(pbVar9,(int)player_tribe);
            if (iVar8 == 0) {
              if (((pbVar9->model == 4) && (pbVar9->tribe != player_tribe)) && (pbVar9->state == 2))
              {
                cVar5 = open_info_panel(pbVar9,&place_6.local_6);
              }
              else if ((player_tribe == pbVar9->tribe) || (pbVar9->model == 0x13)) {
                bVar4 = false;
                if (pbVar9->state == 1) {
                  cVar5 = open_info_panel((T_building *)object_by_id[(short)pbVar9->plan],&place_6.local_6);
                  if (param_2 != '\0') {
                    mark_inspected_place(0,pbVar9->id);
                  }
                }
                else {
                  if (pbVar9->state == 6) {
                    if (pbVar9->plan != 0) {
                      cVar5 = open_info_panel((T_building *)object_by_id[(short)pbVar9->plan],&place_6.local_6
                                             );
                      if (param_2 != '\0') {
                        mark_inspected_place(0,pbVar9->id);
                      }
                      goto LAB_0047b0c4;
                    }
                  }
                  bVar4 = true;
                }
LAB_0047b0c4:
                if ((bVar4) && (pbVar9->model != 10)) {
                  cVar5 = open_info_panel(pbVar9,&place_6.local_6);
                  if (param_2 != '\0') {
                    mark_inspected_place(0,pbVar9->id);
                  }
                }
              }
              else if (pbVar9->tribe == -1) {
                cVar5 = open_info_panel(pbVar9,&place_6.local_6);
                if (param_2 != '\0') {
                  mark_inspected_place(0,pbVar9->id);
                }
              }
            }
            else {
              cVar5 = open_info_panel(pbVar9,&place_6.local_6);
              if (param_2 != '\0') {
                mark_inspected_place(0,pbVar9->id);
              }
            }
          }
        }
      }
      else {
        pbVar9 = (T_building *)object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff];
        cVar5 = open_info_panel(pbVar9,&place_6.local_6);
        building_plan_inside_point((T_building_plan *)pbVar9,place_6.local_4);
        if (param_2 != '\0') {
          mark_inspected_place(place_6.local_4,0);
        }
      }
      if (cVar5 != '\0') goto LAB_0047b149;
      pbVar9 = (T_building *)owned_swamp_at((*(uint32_t *)&target_cell_x),(int)player_tribe);
      if ((pbVar9 != (T_building *)0x0) && (cVar5 = open_info_panel(pbVar9,&place_6.local_6), param_2 != '\0')
         ) {
        mark_inspected_place(&pbVar9->x,0);
      }
    }
  }
  if (cVar5 == '\0') {
    DAT_0089ce51 = 0xffff;
    DAT_0089c6cd = 0;
    return '\0';
  }
LAB_0047b149:
  DAT_0089ce51 = place_6.local_6;
  DAT_0089c6cd = info_panels[(short)place_6.local_6].object;
  return cVar5;
}
