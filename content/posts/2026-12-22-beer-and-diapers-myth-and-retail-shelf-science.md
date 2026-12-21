---
title: "'맥주와 기저귀' 신화의 진실: 장바구니 분석의 함정과 진열 배치가 매출에 미치는 실제 효과"
date: 2026-12-22T08:40:00+09:00
excerpt: "데이터 마이닝 교과서마다 단골로 등장하는 '맥주와 기저귀' 일화는 어디까지 사실일까요? 1992년 Osco Drug 프로젝트의 실제 기록과 원본 데이터 공개 여부를 짚고, 진열 위치·인접 배치·동선 변경이 매출에 미치는 영향을 실증한 주요 마케팅 연구 네 편을 분석합니다."
category: "Marketing Science"
tags: ["Market Basket Analysis", "Data Mining", "Retail Analytics", "Shelf Management", "Cross-Category", "Beer and Diapers"]
---

데이터 마이닝을 처음 배우면 누구나 한 번쯤 듣는 이야기가 있습니다.

*"어느 대형 마트가 장바구니 데이터를 돌려봤더니 금요일 저녁 기저귀를 사는 아빠들이 맥주도 같이 사더라. 두 품목을 옆에 진열했더니 매출이 확 뛰었다."*

Kimiz Dalkir의 *Knowledge Management in Theory and Practice*(1판 p.221~222 / 2판 p.273, Box 8.1)에도 한 편의점 체인의 사례로 똑같은 일화가 실려 있습니다. 그런데 이 유명한 이야기, 진짜일까요? 그리고 실제 데이터를 공개한 적은 있을까요? 궁금해서 원출처와 후속 연구까지 파고들어 봤습니다.

### 덤으로 발견한 교과서 속 이중 아이러니

재미있는 장면이 하나 있습니다. Dalkir는 두 판본 모두 ‘맥주와 기저귀’ 사례 바로 앞 문단에서 벤저민 디즈레일리(Benjamin Disraeli)의 격언을 끌어와 **"통계에는 반드시 현실 검증(reality check)이 필요하다"**고 경고합니다.

> *"There are three kinds of lies: lies, damned lies and statistics."* (거짓말에는 세 가지가 있다. 거짓말, 새빨간 거짓말, 그리고 통계.)

정작 **이 인용구와 바로 아래 사례 모두 팩트체크에서 어긋납니다.**

1. **디즈레일리는 이 말을 한 적이 없습니다.** 그의 연설·서한·저작 어디에도 기록이 없습니다. 1907년 마크 트웨인(Mark Twain)이 자서전에서 *"디즈레일리의 말로 알려진(the remark attributed to Disraeli)"*이라고 소개하며 널리 퍼뜨렸고, 실제 기원은 1891~1892년 무명 인용과 1895년 영국 정치가 레너드 코트니(Leonard H. Courtney)의 연설(*"Wise Statesman"*)로 거슬러 올라가는 작자 미상의 격언입니다.
2. **바로 아래 ‘맥주와 기저귀’ 사례 역시 두 판본 모두 참고문헌·각주·출처·기업명이 단 하나도 없습니다.** 드럭스토어 체인(Osco Drug)을 편의점 체인(convenience stores)으로 적고, 출처 검증 없이 통설을 그대로 옮겼습니다.

‘현실 검증’을 강조하는 문장의 인용구 출처도 틀렸고, 바로 다음 박스의 사례도 출처가 빠져 있는 셈입니다.

---

## 1. 실제 대상은 편의점도, 월마트도 아니었다: 1992년 Osco Drug 프로젝트

상관관계가 발견된 일 자체는 사실입니다. 다만 이후 비즈니스 강연과 교재를 거치며 살이 붙은 부분이 훨씬 많습니다.

* **언제, 누가 분석했나**: 1992년 6월, **NCR**(당시 **Teradata** 소유)의 리테일 컨설팅 부문 부사장 **토머스 블리쇼크(Thomas Blischok)** 팀이 수행한 프로젝트에서 시작됐습니다.
* **어느 체인이었나**: 편의점도 월마트(Walmart)도 아닙니다. 미국 드럭스토어 체인 **Osco Drug**(당시 American Stores 계열) 약 **25개 매장**, **120만 건의 POS 장바구니 거래 데이터**를 데이터베이스 쿼리로 분석했습니다.
* **무엇이 사실이고 무엇이 허구인가**: 분석 결과 오후 5~7시 사이에 기저귀와 맥주가 함께 구매되는 경향이 포착된 건 맞습니다. **하지만 Osco Drug 경영진은 두 품목의 진열 위치를 옮기지 않았습니다.** 충동구매로 매출이 폭증했다는 결말은 나중에 덧씌워진 업계 전설(urban legend)입니다. 당시 Osco Drug가 이 데이터 프로젝트로 실제로 해결하려던 과제는 회전율이 낮은 재고(SKU) 약 5,000개를 골라내고 정리하는 운영 효율화였습니다.

### 원본 데이터는 공개됐을까?

**공개된 적이 없습니다.** 당시 분석에 쓰인 120만 건의 거래 데이터는 Osco Drug의 비공개 기업 자산(proprietary data)이었습니다. 지금 대학 강의나 튜토리얼에서 장바구니 분석(Apriori 등) 실습에 쓰는 데이터는 원본이 아니라 `arules`의 `Groceries`, Kaggle의 *Instacart Market Basket Analysis*(300만 건 이상 주문 데이터), UCI `Online Retail` 같은 대체 공개 데이터셋입니다.

---

## 2. 맥주와 기저귀의 상관관계는 다른 데이터에서도 재현될까?

원본 데이터가 비공개라 동일 조건의 학술적 재현 연구는 없습니다. 대신 Kaggle *Instacart* 같은 대규모 공개 장바구니 데이터를 분석한 후속 연구와 프로젝트들을 보면, 상위 연관규칙은 거의 다 **신선식품·유제품·생필품 같은 일상적 보완재 조합**이 차지합니다. 맥주와 기저귀는 눈에 띄는 고연관 조합으로 거의 등장하지 않습니다.

오프라인과 온라인의 장바구니 성격이 다르다는 점을 감안해도, 핵심은 분명합니다. 1992년 Osco Drug에서 관측된 패턴은 제품 자체의 강한 보완성보다 **퇴근길(오후 5~7시) 오프라인 매장을 잠시 들른 젊은 부모 세대의 방문 맥락이라는 교란변수(confounder)**가 만들어낸 동시구매에 가깝습니다.

상관관계 지표인 `Lift`가 높다고 해서 두 품목을 붙여 놓았을 때 추가 매출이 발생한다는 인과효과가 자동으로 보장되지는 않습니다.

---

## 3. 진열·배치 변경이 매출에 미치는 영향: 4편의 핵심 실증 연구

맥주와 기저귀 일화는 절반의 신화였지만, *"매장 내 진열 위치와 인접성을 바꾸면 매출이 움직인다"*는 질문 자체는 주요 마케팅 저널에서 치밀하게 검증됐습니다.

| 연구 (학술지) | 연구 설계 및 데이터 | 핵심 실증 결과 |
| :--- | :--- | :--- |
| **Drèze, Hoch, & Purk (1994)**<br>*Journal of Retailing* | Dominick’s Finer Foods 대규모 현장 실험 | • 진열 면수(facing) 확대는 품절 방지 임계치를 넘기면 한계수확이 급감<br>• 매장별 판매 속도 맞춤 배치(space-to-movement)는 매출·이익 약 **4%**, **진열 재배치(reorganization)**는 매출 **5~6%** 변화 유발 |
| **Bezawada, Balachander, & Kannan (2009)**<br>*Journal of Marketing* | 대형 유통 체인 스캐너 데이터 + 공간 계량모델(Hierarchical Bayesian) | • 통로·디스플레이 배치는 교차 카테고리(예: 탄산음료↔스낵) 매출에 **유의한 파급효과** 유발<br>• 효과 크기는 **가격 인하·전단 광고 등 전통적 마케팅 믹스 변수와 맞먹는 수준**<br>• 파급효과는 **비대칭적**(A→B ≠ B→A)이며 거리가 멀어질수록 급감 |
| **Chandon, Hutchinson, Bradlow, & Young (2009)**<br>*Journal of Marketing* | 아이트래킹(eye-tracking) + 실제 선택 데이터 | • 진열 면수 증가는 **시각적 주목도**를 높여 선택을 유도<br>• **상단·중단 선반**이 하단 대비 압도적 주목도 확보<br>• 브랜드 평가 자체를 유의하게 끌어올린 위치는 **상단 선반**뿐 |
| **Hui, Inman, Huang, & Suher (2013)**<br>*Journal of Marketing* | RFID·비디오 동선 추적 + 모바일 쿠폰 현장 실험 | • 매장 내 이동 거리가 **55피트(약 16.8m) 늘어날 때마다 비계획(충동) 구매가 평균 약 1달러 증가**<br>• 기본 동선 밖으로 고객을 유도한 모바일 쿠폰이 비계획 지출을 크게 확대(평균 21.29달러 추가) |

---

## 4. 실무자가 놓치기 쉬운 진열 최적화의 역설

네 편의 연구를 나란히 놓고 보면, 단순히 *"같이 많이 사는 두 품목을 옆에 붙인다"*는 접근이 왜 위험한지 선명하게 보입니다.

1. **비대칭 파급효과를 읽어야 합니다.** *Bezawada et al.(2009)*이 보였듯 모든 인접 배치가 양방향으로 같은 힘을 발휘하지 않습니다. 방문 빈도가 높은 목적구매(anchor) 카테고리를 고마진·충동구매 카테고리와 짝지어야 효과가 납니다.
2. **동선 단축은 양날의 검입니다.** *Hui et al.(2013)*의 결과처럼, 기저귀와 맥주처럼 매장 양 끝에 있던 품목을 나란히 옮기면 당장의 쇼핑 편의는 올라갑니다. 하지만 **고객이 매장 안을 덜 걷게 되면서 다른 통로에서 발생했을 비계획 구매 기회가 사라집니다.** 대형 마트들이 필수 품목을 매장 깊숙한 곳과 서로 먼 구역에 분산 배치하는 데는 다 이유가 있습니다.

데이터에서 재미있는 상관관계를 하나 찾는 건 쉽습니다. 진짜 어려운 일은 그 숫자를 매장 공간에 적용했을 때 **잠식 효과와 동선 기회비용까지 감안해 전체 장바구니 크기가 정말 커지는가**를 검증하는 일입니다. 지금 여러분이 보고 있는 대시보드의 '함께 구매된 상품' 지표는, 동선을 줄여 매출을 깎아먹는 함정을 숨기고 있지 않나요?

---

## 📚 참고자료

1. Daniel J. Power (2002), *"What is the 'true story' about using data mining to identify a relationship between sales of beer and diapers?"*, DSSResources.COM (*DSS News*, Vol. 3, No. 23, Nov. 10, 2002). [http://dssresources.com/faq/article.php?id=41](http://dssresources.com/faq/article.php?id=41)
2. TechMonitor, *"Urban myth disproved: beer and diapers don't mix"*. [https://www.techmonitor.ai/technology/urban_myth_disproved_beer_and_diapers_dont_mix/](https://www.techmonitor.ai/technology/urban_myth_disproved_beer_and_diapers_dont_mix/)
3. Xavier Drèze, Stephen J. Hoch, & Mary E. Purk (1994), *"Shelf Management and Space Elasticity,"* *Journal of Retailing*, 70(4), 301–326.
4. Ram Bezawada, Subramanian Balachander, & P. K. Kannan (2009), *"Cross-Category Effects of Aisle and Display Placements: A Spatial Modeling Approach and Insights,"* *Journal of Marketing*, 73(3), 99–113.
5. Pierre Chandon, J. Wesley Hutchinson, Eric T. Bradlow, & Scott H. Young (2009), *"Does In-Store Marketing Work? Effects of the Number and Position of Shelf Facings on Brand Attention and Evaluation at the Point of Purchase,"* *Journal of Marketing*, 73(6), 1–17.
6. Sam K. Hui, J. Jeffrey Inman, Yanliu Huang, & Jacob Suher (2013), *"The Effect of In-Store Travel Distance on Unplanned Spending: Applications to Mobile Promotion Strategies,"* *Journal of Marketing*, 77(2), 1–16. [NYU Stern Research Summary](https://www.stern.nyu.edu/experience-stern/faculty-research/hui-mobilead-increase-spending)
7. Kimiz Dalkir, *Knowledge Management in Theory and Practice* (1st ed., pp. 221–222; 2nd ed. with Jay Liebowitz, p. 273, Box 8.1 *"A vignette: Beer with your diapers"*).
8. University of York, Department of Mathematics, *"Lies, Damned Lies and Statistics"*. [https://www.york.ac.uk/depts/maths/histstat/lies.htm](https://www.york.ac.uk/depts/maths/histstat/lies.htm)
9. The Phrase Finder, *"Lies, damned lies, and statistics"*. [https://www.phrases.org.uk/meanings/lies-damned-lies-and-statistics.html](https://www.phrases.org.uk/meanings/lies-damned-lies-and-statistics.html)
10. Wikipedia, *"Lies, damned lies, and statistics"*. [https://en.wikipedia.org/wiki/Lies,_damned_lies,_and_statistics](https://en.wikipedia.org/wiki/Lies,_damned_lies,_and_statistics)
