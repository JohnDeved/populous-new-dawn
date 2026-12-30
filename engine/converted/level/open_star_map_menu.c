#include "../original.h"

// 0042cde0
/* Menu over the star map */

void open_star_map_menu(void)

{
  int iVar1;

  iVar1 = DAT_00d0a874;
  if ((star_map_flags & 0x100) == 0) {
    star_map_flags = star_map_flags | 0x100;
    open_menu(0x15);
    set_font_polypool_mem_ptr();
    iVar1 = window_in_front();
    if ((DAT_00d0a870 & 1) == 0) {
      DAT_00d0a870 = DAT_00d0a870 | 1;
      DAT_00d0a874 = iVar1;
    }
    if ((DAT_00d0a874 != iVar1) || ((menu_flags & 0x40) != 0)) {
      update_screen_2((void *)0x0,0,0);
      menu_flags = menu_flags & 0xffffffbf;
    }
    DAT_00d0a874 = iVar1;
    iVar1 = window_in_front();
    if ((DAT_00d0a870 & 1) == 0) {
      DAT_00d0a870 = DAT_00d0a870 | 1;
      DAT_00d0a874 = iVar1;
    }
    if ((DAT_00d0a874 != iVar1) || ((menu_flags & 0x40) == 0)) {
      update_screen_2((void *)fepointe_sprite_file_ext.mem_start,0,0);
      menu_flags = menu_flags | 0x40;
    }
  }
  DAT_00d0a874 = iVar1;
  return;
}
