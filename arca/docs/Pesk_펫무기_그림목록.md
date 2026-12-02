# Pesk 펫·무기 새 그림 (PixelLab, 2026-12-02)

선생님 요청 「아르카와 연동해서 그려야 하는 펫이랑 무기 다 그려줘(PixelLab)」. Pesk 의 지금 펫(`pet-sprites.js`, 벡터)·무기(`avatar-sprites.js`·`avatar-extras.js`, LPC)를 **아르카 그림체**로 다시 그렸다.
아르카의 펫(48점, 옆모습 + 걷기)·무기 아이콘(32점)을 그림체 참고(style_images)로 보내 같은 모양이 나오게 했다. 미리보기 `docs/Pesk_펫무기_그림.png`.
**아직 Pesk 화면에는 연결하지 않았다**(그림만). 연결은 프롬프트 H4(`docs/설계_Pesk연결.md`)에서.

- 출처: PixelLab(티어 1 구독), `create_1_direction_object` 3번(펫 16+12, 무기 15) + 펫 걷기 `animate_object` v3 4장 × 28. 쓴 생성 약 58번.
- 만든 기록: `tools/pixellab/state_objs.json` 의 `pk_…` 키(다시 받기 `node tools/pixellab/run_objs.mjs <키>`).
- 그림 목록: `data/hd-assets.js` 에 들어감(`HDA.pets.pk_*`, `HDA.icons.pk_w_*`). 이름 끝 숫자가 움직임 장 번호로 읽히지 않게 단계는 `_s1`~`_s4`.

## 펫 (48×48, `assets/hd/pets/`)
기본 `pk_<종류>_s<단계>.png`, 걷기 `pk_<종류>_s<단계>_0~3.png`(슬라임은 통통 튀기, 토끼는 깡충).

| Pesk 펫 id | 이름 | 등급 | 그림 |
|---|---|---|---|
| `p_chick` | 병아리 → 중병아리 → 수탉 | 일반 | `pk_chick_s1~s3` |
| `p_cat` | 아기 고양이 → 고양이 → 기사 고양이 | 일반 | `pk_cat_s1~s3` |
| `p_dog` | 강아지 → 개 → 기사 강아지 | 일반 | `pk_dog_s1~s3` |
| `p_slime` | 꼬마 슬라임 → 슬라임 → 얼음 슬라임 | 일반 | `pk_slime_s1~s3` |
| `p_rabbit` | 아기 토끼 → 토끼 → 기사 토끼 | 일반 | `pk_rabbit_s1~s3` |
| `p_cat_bk` | 검은 고양이 (3단계 보라 망토 기사) | 희귀 | `pk_cat_bk_s1~s3` |
| `p_slime_p` | 분홍 슬라임 | 유니크 | `pk_slime_p_s1~s3` |
| `p_slime_r` | 무지개 슬라임 | 희귀 | `pk_slime_r_s1~s3` |
| `p_chick_g` | 황금 병아리 → … → **황금 왕 수탉(4단계, 전설만)** | 전설 | `pk_chick_g_s1~s4` |

## 무기 (32×32 아이콘, `assets/hd/icons/`) — 아르카 손 무기(`rpgHand`)와 같은 크기라 손에 들 수도 있음
| Pesk 무기 id | 이름 | 그림 |
|---|---|---|
| `w_sword` | 롱소드 | `pk_w_sword` |
| `w_dagger` | 단검 | `pk_w_dagger` |
| `w_axe` | 전투도끼 | `pk_w_axe` |
| `w_mace` | 메이스 | `pk_w_mace` |
| `w_spear` | 창 | `pk_w_spear` |
| `w_staff` | 마법 지팡이 | `pk_w_staff` |
| `w_crystal` | 수정 지팡이 | `pk_w_crystal` |
| `w_sword_flame` | 불꽃 검 | `pk_w_sword_flame` |
| `w_sword_frost` | 서리 검 | `pk_w_sword_frost` |
| `w_staff_arcane` | 비전 지팡이 | `pk_w_staff_arcane` |
| `w_axe_gold` | 황금 도끼 | `pk_w_axe_gold` |
| `w_crystal_rose` | 장미 수정 | `pk_w_crystal_rose` |
| `w_spear_storm` | 폭풍 창 | `pk_w_spear_storm` |
| `w_staff_wisdom` | 지혜의 지팡이 | `pk_w_staff_wisdom` |
| `w_sword_brave` | 용기의 검 | `pk_w_sword_brave` |

## 남은 일
- Pesk 마이룸·펫 화면이 벡터 펫(`PET_DATAURL`) 대신 이 그림을 쓰게 하기, 무기 아이콘·손 무기 바꾸기(H4).
- 강아지 1·2단계 몸집 차이가 작음 → 화면에서 1단계를 조금 작게 보여 주거나 다시 그리기(생성 10번).
