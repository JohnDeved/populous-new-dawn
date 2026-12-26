#include "../original.h"

// 00429c70
/* Load the landscape's palette, fade, ghost and alpha tables and find the tribe colours */

void load_landscape_colors(void)

{
  byte bVar1;
  int iVar2;
  int iVar3;
  uint uVar4;
  int iVar5;
  uint *puVar6;
  struct __attribute__((packed)) { undefined1 local_8[4]; undefined1 local_4[4]; } frame_8;

  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,&pal0_filename_template);
  read_file_to_mem(global_string_buffer,pal0_mem,0x400,frame_8.local_4);
  set_pal0_mem_2();
  set_text_palette_entries(pal0_mem,1);
  update_screen_4(1);
  copy_palette_to_global(pal0_mem);
  update_palettes_4();
  set_global_resource(6,6,(T_sprite_container *)0x0,0);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,&fade0_filename_template);
  read_file_to_mem(global_string_buffer,fade0_mem,0x4000,frame_8.local_8);
  set_global_resource(5,6,(T_sprite_container *)0x0,0x4000);
  reset_global_palettes_4a3200();
  no_file_message();
  file_name_validation(global_string_buffer,&ghost0_filename_template);
  read_file_to_mem(global_string_buffer,&ghost0_mem,0x10000,frame_8.local_8);
  set_global_resource(5,6,(T_sprite_container *)0x0,0x10000);
  load_al0(pal0_mem);
  set_global_resource(5,6,(T_sprite_container *)0x0,0x10000);
  find_basic_colors(pal0_mem,&global_palette_indexes);
  iVar5 = 0xff;
  set_text_palette_entries(pal0_mem,0);
  do {
    puVar6 = pal0_mem + iVar5;
    iVar3 = *(byte *)((int)puVar6 + 2) - 10;
    if (iVar3 < 1) {
      iVar3 = 0;
    }
    uVar4 = (byte)*puVar6 + 0x14;
    if (0x3e < uVar4) {
      uVar4 = 0x3f;
    }
    iVar2 = *(byte *)((int)puVar6 + 1) - 10;
    if (iVar2 < 1) {
      iVar2 = 0;
    }
    bVar1 = find_palette_min_element(pal0_mem,(byte)iVar2,(byte)uVar4,(byte)iVar3);
    palette_related[iVar5] = bVar1;
    iVar5 = iVar5 + -1;
  } while (-1 < iVar5);
  tribe_palette[0][0] = find_palette_min_element(pal0_mem,0,0,0xbf);
  tribe_palette[0][1] = find_palette_min_element(pal0_mem,0,0,0xff);
  tribe_palette[0][2] = find_palette_min_element(pal0_mem,0,0,0x7f);
  tribe_palette[1][0] = find_palette_min_element(pal0_mem,0xbf,0,0);
  tribe_palette[1][1] = find_palette_min_element(pal0_mem,0xff,0,0);
  tribe_palette[1][2] = find_palette_min_element(pal0_mem,0x7f,0,0);
  tribe_palette[2][0] = find_palette_min_element(pal0_mem,0xbf,0xbf,0);
  tribe_palette[2][1] = find_palette_min_element(pal0_mem,0xff,0xff,0);
  tribe_palette[2][2] = find_palette_min_element(pal0_mem,0x7f,0x7f,0);
  tribe_palette[3][0] = find_palette_min_element(pal0_mem,0,0xbf,0);
  tribe_palette[3][1] = find_palette_min_element(pal0_mem,0,0xff,0);
  tribe_palette[3][2] = find_palette_min_element(pal0_mem,0,0x7f,0);
  set_text_palette_entries(pal0_mem,1);
  return;
}
