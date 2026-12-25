#include "../original.h"

// 004049d0
/* Enter state 2: open it, finished model, footprint, dock check, first value of the birth work */

void finish_building(T_building *building)

{
  ushort *obj;
  sbyte sVar1;
  byte bVar2;
  T_object *poVar3;
  uint uVar4;
  char cVar5;
  undefined2 uVar6;
  short sVar7;
  T_object *poVar8;
  int iVar9;
  int iVar10;
  char local_326;
  char cStack_325;
  struct __attribute__((packed)) { undefined2 uStack_324; undefined2 uStack_322; undefined4 local_320; char tail[796]; } frame_324;

  obj = &building->sprite;
  building->stage = 4;
  poVar8 = (T_object *)0x0;
  *(byte *)&building->building_flags = (byte)building->building_flags | 8;
  set_object_model(obj,(byte)*(undefined2 *)&unit_type_array_building[building->model].draw_type,
                   building->finished_model);
  if (((building->annex != 0) && (poVar3 = object_by_id[building->annex], (poVar3->flags2 & 1) == 0)
      ) && (poVar3->class != 0)) {
    poVar8 = poVar3;
  }
  if (poVar8 != (T_object *)0x0) {
    poVar8->draw_stage = 4;
    set_object_model(&poVar8->sprite,
                     (byte)*(undefined4 *)&hut_annex_models[poVar8->substate].draw_type,
                     (ushort)hut_annex_models[poVar8->substate].model);
    if ((poVar8->render_flags & 8) != 0) {
      poVar8->morph = objs0_mem[(short)poVar8->sprite].morph_index;
    }
  }
  sVar1 = objs0_mem[(short)*obj].shapes
          [(short)((int)((int)(short)building->angle +
                        ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  frame_324.local_320 = CONCAT31(((B3 *)((uint8_t *)&(frame_324.local_320) + 1))->v,
                       (char)((ushort)(((short)shapes[sVar1].outside_x +
                                       (ushort)shapes[sVar1].origin_x * -4) * 0x40 +
                                      building->anchor_x) >> 8)) & 0xfffffffe;
  frame_324.local_320 = CONCAT22(PART(frame_324.local_320,2,2),
                       CONCAT11((char)((ushort)(((short)shapes[sVar1].outside_y +
                                                (ushort)shapes[sVar1].origin_y * -4) * 0x40 +
                                               building->anchor_y) >> 8),(undefined1)frame_324.local_320)) &
              0xfffffeff;
  end_timber_search(&building->wood_search,frame_324.local_320);
  bVar2 = building->model;
  if (((bVar2 != 4) && (0xc < bVar2)) && (bVar2 < 0xf)) {
    iVar9 = (int)(short)((int)((int)(short)building->angle +
                              ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9);
    iVar10 = (int)objs0_mem[(short)*obj].shapes[iVar9];
    uVar6 = anchor_to_cell(&building->anchor_x);
    local_326 = (char)uVar6;
    cStack_325 = (char)((ushort)uVar6 >> 8);
    shape_cells(iVar10,CONCAT22(frame_324.uStack_324,
                                CONCAT11(cStack_325 - shapes[iVar10].origin_y,
                                         local_326 - shapes[iVar10].origin_x)),&frame_324.local_320,
                &frame_324.uStack_324);
    cVar5 = dock_lane_is_clear(&frame_324.local_320,CONCAT22(frame_324.uStack_322,frame_324.uStack_324),iVar9);
    if (cVar5 == '\0') {
      create_object(7,0x53,building->tribe,(T_position *)&building->x);
    }
    play_sound(building,0xd7,0);
  }
  end_site_smoke((T_person *)building);
  register_building_footprint(building,'\x01');
  building->growth = 0;
  uVar4 = unit_type_array_building[building->model].flags;
  if ((uVar4 & 0x400) != 0) {
    sVar7 = birth_work_needed(CONCAT31((int3)(uVar4 >> 8),building->tribe),building->model);
    building->progress = sVar7 + -0x36;
    return;
  }
  if ((uVar4 & 0x40) != 0) {
    building->progress = 0;
  }
  return;
}
