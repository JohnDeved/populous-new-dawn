#include "../interface/menus.h"

// Texts with the names of the missions, and of other levels
static const int16_t campaign[25] = {
  610, 640, 647, 653, 660, 663, 667, 671, 674, 678, 683, 685, 687, 689, 691, 693, 696, 698, 700, 706, 708,
  712, 714, 716, 718};
static const int16_t others[][2] = {
  {28, 1240}, {29, 1241}, {30, 1242}, {80, 720}, {82, 721}, {83, 722}, {84, 723}, {94, 724}, {100, 725}, {109,
  726}, {110, 728}, {111, 727}, {112, 729}, {120, 730}, {127, 732}, {128, 733}, {131, 731}, {133, 734}, {134,
  1243}};

// 004c3c40
/* Number and name of a level, or of an entry of `levels_found` */
void level_title(wchar_t *title, int level, int by_number)
{
  int number = by_number ? level : levels_numbers[level];
  if (number >= 1 && number <= 25) {
    _swprintf(title, L"%02d : %s", number, (&texts)[campaign[number - 1]]);
    return;
  }
  for (int i = 0; i < sizeof(others) / sizeof(*others); i++)
    if (others[i][0] == number) {
      _swprintf(title, L"%s", (&texts)[others[i][1]]);
      return;
    }
  _swprintf(title, L"%s", level == -1 ? L"" : level_names[level]);
}
