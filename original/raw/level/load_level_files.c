#include "../original.h"

// 00484a10
/* Read land and object records of a level and create the objects */

uint load_level_files(uint level_num)

{
  byte bVar1;
  int iVar2;
  undefined2 *puVar3;
  T_object *poVar4;
  int *piVar5;
  int iVar6;
  T_cell *pcVar7;
  undefined2 *puVar8;
  int *piVar9;
  char *pcVar10;
  undefined2 *puVar11;
  ushort *puVar12;
  byte *pbVar13;
  T_object *poVar14;
  T_object *object;
  byte unit_class;
  byte bVar15;
  byte bVar16;
  struct __attribute__((packed)) { undefined4 local_25c; int local_258; T_position pStack_254; char gap_24c[2]; int iStack_24c; int iStack_248; int local_244[5]; byte abStack_230[16]; char local_220[272]; undefined1 local_110[272]; } frame_25c;

  frame_25c.local_244[0] = 0;
  frame_25c.local_244[1] = 0;
  frame_25c.local_244[2] = 0;
  frame_25c.local_244[3] = 0;
  frame_25c.local_258 = 0;
  if (level_table[0x308] == level_num) {
    load_level_flags = load_level_flags | 0x200;
  }
  else {
    load_level_flags = load_level_flags & 0xfffffdff;
  }
  iVar2 = 0;
  do {
    *(int *)(frame_25c.abStack_230 + iVar2 * 4) = iVar2;
    iVar2 = iVar2 + 1;
  } while (iVar2 < 4);
  clear_terrain_queue();
  get_global_file_path(frame_25c.local_110,s_LEVELS_0059cd2c,0);
  _sprintf(frame_25c.local_220,s__s__s_03d__s_00599838,frame_25c.local_110,s_LEVL2_00599848,level_num,&DAT_00599850);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,frame_25c.local_220);
  iVar2 = open_file(&frame_25c.local_25c,global_string_buffer,0x80000001);
  if (iVar2 != 0) {
    memcpy_1(frame_25c.local_110,s_LEVELS_0059cd2c,0);
    _sprintf(frame_25c.local_220,s__s__s_03d__s_00599838,frame_25c.local_110,s_LEVL2_00599848,level_num,&DAT_00599850);
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,frame_25c.local_220);
    iVar2 = open_file(&frame_25c.local_25c,global_string_buffer,0x80000001);
    if (iVar2 != 0) {
      return 0;
    }
  }
  _sprintf(frame_25c.local_220,s__s__s_03d__s_00599838,frame_25c.local_110,s_LEVL2_00599848,level_num,&DAT_00599834);
  bVar1 = read_level_version(frame_25c.local_220);
  if (bVar1 == 0) {
    close_handle(frame_25c.local_25c);
    return 0;
  }
  if (bVar1 < 10) {
    no_file_message();
    read_file(frame_25c.local_25c,big_temp_buffer,0x8000,&frame_25c.local_258);
    if (frame_25c.local_258 != 0x8000) {
      close_handle(frame_25c.local_25c);
      return 0;
    }
    iVar6 = 0x4000;
    puVar3 = (undefined2 *)big_temp_buffer;
    iVar2 = 0x8a03e4;
    do {
      *(undefined2 *)(iVar2 + 4) = *puVar3;
      puVar3 = puVar3 + 1;
      iVar6 = iVar6 + -1;
      iVar2 = iVar2 + 0x10;
    } while (iVar6 != 0);
    queue_terrain_update(0,0x40,1);
    close_handle(frame_25c.local_25c);
    sunlight_init_default();
    return 1;
  }
  no_file_message();
  read_file(frame_25c.local_25c,big_temp_buffer,0x8000,&frame_25c.local_258);
  if (frame_25c.local_258 != 0x8000) {
    close_handle(frame_25c.local_25c);
    return 0;
  }
  iVar6 = 0x4000;
  iVar2 = 0x8a03e4;
  puVar3 = (undefined2 *)big_temp_buffer;
  do {
    *(undefined2 *)(iVar2 + 4) = *puVar3;
    puVar3 = puVar3 + 1;
    iVar6 = iVar6 + -1;
    iVar2 = iVar2 + 0x10;
  } while (iVar6 != 0);
  queue_terrain_update(0,0x40,0);
  update_walk_masks(0,0x40);
  no_file_message();
  read_file(frame_25c.local_25c,big_temp_buffer,0x4000,&frame_25c.local_258);
  if (frame_25c.local_258 != 0x4000) {
    close_handle(frame_25c.local_25c);
    return 0;
  }
  no_file_message();
  read_file(frame_25c.local_25c,big_temp_buffer,0x4000,&frame_25c.local_258);
  if (frame_25c.local_258 != 0x4000) {
    close_handle(frame_25c.local_25c);
    return 0;
  }
  no_file_message();
  read_file(frame_25c.local_25c,big_temp_buffer,0x4000,&frame_25c.local_258);
  if (frame_25c.local_258 != 0x4000) {
    close_handle(frame_25c.local_25c);
    return 0;
  }
  pcVar7 = game_state.cells;
  iVar2 = 0x4000;
  pcVar10 = (char *)big_temp_buffer;
  do {
    if (*pcVar10 != '\0') {
      pcVar7->flags = pcVar7->flags | 4;
    }
    pcVar7 = pcVar7 + 1;
    pcVar10 = pcVar10 + 1;
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  no_file_message();
  read_file(frame_25c.local_25c,big_temp_buffer,0x40,&frame_25c.local_258);
  if (frame_25c.local_258 != 0x40) {
    close_handle(frame_25c.local_25c);
    return 0;
  }
  puVar3 = (undefined2 *)&game_state.tribes[0].field_0x8a1;
  puVar11 = (undefined2 *)big_temp_buffer;
  do {
    puVar8 = (undefined2 *)((int)puVar3 + 0xc65);
    *puVar3 = *puVar11;
    puVar3[1] = puVar11[1];
    puVar3 = puVar8;
    puVar11 = puVar11 + 8;
  } while (puVar8 < (undefined2 *)((int)&game_state.cells[0x81].building + 1));
  no_file_message();
  read_file(frame_25c.local_25c,big_temp_buffer,3,&frame_25c.local_258);
  if (frame_25c.local_258 != 3) {
    close_handle(frame_25c.local_25c);
    return 0;
  }
  poVar14 = (T_object *)0x1;
  game_state.sun_angle = *(byte *)(big_temp_buffer + 2);
  reset_sun_direction();
  frame_25c.iStack_248 = 0x14;
  iVar2 = frame_25c.iStack_24c;
  do {
    frame_25c.iStack_24c = iVar2;
    no_file_message();
    read_file(frame_25c.local_25c,big_temp_buffer,0x157c,&frame_25c.local_258);
    if (frame_25c.local_258 != 0x157c) {
      close_handle(frame_25c.local_25c);
      return 0;
    }
    frame_25c.iStack_24c = 100;
    pbVar13 = (byte *)(big_temp_buffer + 1);
    do {
      if (*pbVar13 != 0) {
        frame_25c.pStack_254.x = *(ushort *)(pbVar13 + 2);
        frame_25c.pStack_254.y = *(ushort *)(pbVar13 + 4);
        frame_25c.pStack_254.height = 0;
        if ((int)(char)pbVar13[1] < (int)(uint)game_state.tribes_in_level) {
          if ((*pbVar13 == 7) && (pbVar13[-1] == 0x51)) {
            pbVar13[1] = 0;
          }
          if ((*pbVar13 == 6) && (pbVar13[-1] == 6)) {
            pbVar13[1] = 0;
          }
          bVar16 = pbVar13[1];
          if (bVar16 != 0xff) {
            frame_25c.local_244[(char)bVar16] = frame_25c.local_244[(char)bVar16] + 1;
          }
          bVar15 = *pbVar13;
          if ((((bVar15 != 3) || (((byte)session_flags & 8) == 0)) && (bVar15 != 9)) &&
             (((bVar15 != 6 || (pbVar13[-1] != 9)) && ((bVar15 != 7 || (pbVar13[-1] != 0x53)))))) {
            if (bVar15 == 2) {
              *(int *)creation_args_top =
                   (int)(*(int *)(pbVar13 + 6) + (*(int *)(pbVar13 + 6) >> 0x1f & 0x1ffU)) >> 9;
              *(undefined4 *)&creation_args_top->field_0x4 = 0;
              creation_args_top->unit_ptr = (T_object *)0x2;
              *(undefined4 *)&creation_args_top->field_0xc = 0xffffffff;
              *(undefined4 *)&creation_args_top->field_0x10 = 0;
              creation_args_top = creation_args_top + 1;
              has_creation_args = 1;
              bVar16 = pbVar13[1];
              bVar15 = pbVar13[-1];
              unit_class = *pbVar13;
            }
            else {
              if (bVar15 == 1) {
                if (pbVar13[-1] == 7) {
                  pbVar13[1] = frame_25c.abStack_230[(char)bVar16 * 4];
                }
                else if (((byte)session_flags & 8) != 0) {
                  pbVar13[1] = 0xff;
                  pbVar13[-1] = 1;
                }
              }
              bVar16 = pbVar13[1];
              bVar15 = pbVar13[-1];
              unit_class = *pbVar13;
            }
            poVar4 = create_object(unit_class,bVar15,bVar16,&frame_25c.pStack_254);
            if (poVar4 != (T_object *)0x0) {
              if (poVar4->class == 0) {
                pbVar13[-1] = 3;
              }
              finish_level_object(poVar4,(T_level_object *)(pbVar13 + -1));
              poVar4->next_in_list = poVar14;
            }
          }
        }
      }
      poVar14 = (T_object *)((int)&poVar14->previous + 1);
      pbVar13 = pbVar13 + 0x37;
      frame_25c.iStack_24c = frame_25c.iStack_24c + -1;
    } while (frame_25c.iStack_24c != 0);
    frame_25c.iStack_248 = frame_25c.iStack_248 + -1;
    iVar2 = 0;
  } while (frame_25c.iStack_248 != 0);
  link_level_triggers();
  for (poVar14 = objects_active; poVar14 != (T_object *)0x0; poVar14 = poVar14->next) {
    poVar14->next_in_list = (T_object *)0x0;
  }
  create_vaults();
  suspend_trigger_templates();
  for (poVar14 = objects_active; poVar4 = objects_active, object = first_object,
      poVar14 != (T_object *)0x0; poVar14 = poVar14->next) {
    poVar14->flags4 = poVar14->flags4 & 0xbfffffff;
  }
  for (; first_object = object, poVar4 != (T_object *)0x0; poVar4 = poVar4->next) {
    if ((poVar4->class == 6) && (poVar4->model == 6)) {
      puVar12 = (ushort *)&poVar4->field_0x72;
      iVar2 = 10;
      do {
        if (*puVar12 != 0) {
          object_by_id[*puVar12]->flags4 = object_by_id[*puVar12]->flags4 | 0x40000000;
        }
        puVar12 = puVar12 + 1;
        iVar2 = iVar2 + -1;
      } while (iVar2 != 0);
    }
    object = first_object;
  }
  if (object < unit_array_ptr_end_1) {
    do {
      if ((((object->class == 7) && (object->model == 0x59)) && (interface_state != '\x03')) &&
         ((object->flags4 & 0x40000000) == 0)) {
        store_island(object);
      }
      object = object + 1;
    } while (object < unit_array_ptr_end_1);
  }
  update_cell_shading(0,0x40);
  piVar5 = frame_25c.local_244;
  piVar9 = &game_state.tribes[0].defeat_timer;
  do {
    if (*piVar5 == 0) {
      *piVar9 = 0x61;
    }
    piVar9 = (int *)((int)piVar9 + 0xc65);
    piVar5 = piVar5 + 1;
  } while (piVar5 < frame_25c.local_244 + 4);
  if (10 < bVar1) {
    no_file_message();
    read_file(frame_25c.local_25c,big_temp_buffer,0x96,&frame_25c.local_258);
    if (frame_25c.local_258 != 0x96) {
      close_handle(frame_25c.local_25c);
      return 0;
    }
  }
  close_handle(frame_25c.local_25c);
  return 1;
}
