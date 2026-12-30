#include "star_map.h"

enum { LAST_BUTTON = -0x80000000, LARGE = 2, SCREEN_WIDTH = 640, SCREEN_HEIGHT = 480 };

typedef struct { uint32_t pixels; uint16_t width, height; } Picture;

// A file of pictures: their number at 4, then width, height and place of each
SMALL void read_pictures(void)
{
  int32_t length;
  uint8_t *file = (uint8_t *)big_temp_buffer;
  file_name_validation(global_string_buffer, s_data_plspanel_spr_0059e38c);
  read_file_to_mem(global_string_buffer, file, 0xfffffff, &length);
  int count = PART(*file, 4, 4);
  Picture *pictures = malloc_1(count * sizeof(Picture));
  for (int i = 0; i < count; i++) {
    uint8_t *entry = file + 8 + 8 * i;
    pictures[i] = (Picture){ 0, PART(*entry, 0, 2), PART(*entry, 2, 2) };
  }
  pls_panel_sprites.mem_start = (uint32_t)pictures;
  pls_panel_sprites.sprite_num = count;
}

// 0047e3e0
/* The panel of the star map stands in the middle of the lower edge, and its buttons on it */
void load_star_map_panel(void)
{
  if (pls_panel_sprites.mem_start == 0) {
    read_pictures();
    Picture *panel = (Picture *)pls_panel_sprites.mem_start;
    int left = SCREEN_WIDTH / 2 - panel->width / 2, top = SCREEN_HEIGHT - panel->height;
    T_star_map_button *button = star_map_buttons;
    for (; button->kind != LAST_BUTTON; button++) {
      int nearer = button->kind == LARGE ? 2 : 1;
      button->x += left - nearer;
      button->y += top - nearer;
      button->pressed = 0;
    }
    star_map_button_count = button - star_map_buttons;
  }
  start_button_pressed = 0;
  start_button_pointed = 0;
}
