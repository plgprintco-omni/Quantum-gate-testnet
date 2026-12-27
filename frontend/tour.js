/* Quantum Gate flight guide. Self-contained tour with local neural narration. */
(function () {
  'use strict';
  if (window.__qgTourLoaded) return;
  window.__qgTourLoaded = true;

  var STORE = 'qg-tour-v1';
  var VOICE_KEY = 'qg-tour-voice';
  var PULSE_KEY = 'qg-tour-pulse-done';
  var AUDIO_BASE = './assets/tour-audio/';

  /* ---- Tour translations (all 25 site languages) ---- */
  var TOUR_I18N = {"Mission Control":{"es":"Control de misión","pt":"Controle da Missão","fr":"Contrôle de mission","de":"Missionskontrolle","it":"Controllo della missione","nl":"Missiecontrole","ru":"Управление миссией","uk":"Контроль місії","pl":"Kontrola Misji","tr":"Görev Kontrolü","ar":"مراقبة المهمة","hi":"मिशन नियंत्रण","bn":"মিশন নিয়ন্ত্রণ","ur":"مشن کنٹرول","zh":"任务控制中心","zh-TW":"任務控制中心","ja":"ミッションコントロール","ko":"미션 컨트롤","vi":"Kiểm soát nhiệm vụ","th":"การควบคุมภารกิจ","id":"Kontrol Misi","ms":"Kawalan Misi","tl":"Kontrol ng Misyon","sv":"Uppdragskontroll"},"Mission Control →":{"es":"Control de misión →","pt":"Controle da Missão →","fr":"Contrôle de mission →","de":"Missionskontrolle →","it":"Controllo missione →","nl":"Missiecontrole →","ru":"Центр управления полетами →","uk":"Контроль місії →","pl":"Kontrola Misji →","tr":"Görev Kontrolü →","ar":"التحكم في المهمة →","hi":"मिशन नियंत्रण →","bn":"মিশন নিয়ন্ত্রণ →","ur":"مشن کنٹرول →","zh":"任务控制 →","zh-TW":"任務控制 →","ja":"ミッションコントロール →","ko":"미션 컨트롤 →","vi":"Kiểm soát nhiệm vụ →","th":"การควบคุมภารกิจ →","id":"Kontrol Misi →","ms":"Kawalan Misi →","tl":"Kontrol ng Misyon →","sv":"Uppdragskontroll →"},"Registered Wallet to Receive Funds":{"es":"Monedero registrado para recibir fondos","pt":"Carteira Registrada para Receber Fundos","fr":"Portefeuille enregistré pour recevoir des fonds","de":"Registrierte Wallet zum Empfang von Geldern","it":"Portafoglio registrato per ricevere fondi","nl":"Geregistreerde portemonnee om geld te ontvangen","ru":"Зарегистрированный кошелек для получения средств","uk":"Зареєстрований гаманець для отримання коштів","pl":"Zarejestrowany portfel do otrzymywania środków","tr":"Fon Almak için Kayıtlı Cüzdan","ar":"المحفظة المسجلة لتلقي الأموال","hi":"धनराशि प्राप्त करने के लिए पंजीकृत वॉलेट","bn":"তহবিল প্রাপ্তির জন্য নিবন্ধিত ওয়ালেট","ur":"فنڈز حاصل کرنے کے لیے رجسٹرڈ والیٹ","zh":"注册钱包接收资金","zh-TW":"註冊錢包接收資金","ja":"資金を受け取るための登録済みウォレット","ko":"자금을 받기 위해 등록된 지갑","vi":"Ví đã đăng ký để nhận tiền","th":"กระเป๋าเงินที่ลงทะเบียนเพื่อรับเงิน","id":"Dompet Terdaftar untuk Menerima Dana","ms":"Dompet Berdaftar untuk Menerima Dana","tl":"Nakarehistrong Wallet para Makatanggap ng Mga Pondo","sv":"Registrerad plånbok för att ta emot pengar"},"0.25% of bridge fees is redistributed pro-rata to contributors. Contributors also receive DAO governance voting rights.":{"es":"El 0,25% de las tarifas puente se redistribuye prorrateadamente entre los contribuyentes. Los contribuyentes también reciben derechos de voto de gobernanza de DAO.","pt":"0,25% das taxas-ponte são redistribuídas proporcionalmente aos contribuintes. Os contribuidores também recebem direitos de voto de governança DAO.","fr":"0,25% des frais de pont sont redistribués au prorata aux contributeurs. Les contributeurs reçoivent également des droits de vote pour la gouvernance du DAO.","de":"0,25 % der Überbrückungsgebühren werden anteilig an die Beitragszahler umverteilt. Mitwirkende erhalten außerdem Stimmrechte für die DAO-Governance.","it":"Lo 0,25% delle commissioni ponte viene ridistribuito proporzionalmente ai contribuenti. I contributori ricevono anche i diritti di voto sulla governance di DAO.","nl":"0,25% van de overbruggingsvergoedingen wordt pro rata herverdeeld onder de contribuanten. Bijdragers ontvangen ook stemrecht voor het DAO-bestuur.","ru":"0,25% промежуточных сборов пропорционально перераспределяются между вкладчиками. Участники также получают право голоса по управлению DAO.","uk":"0,25% гонорарів за прохідний період перерозподіляються пропорційно між вкладниками. Учасники також отримують право голосу в управлінні DAO.","pl":"0,25% opłat pomostowych jest redystrybuowane proporcjonalnie pomiędzy płatnikami. Współtwórcy otrzymują również prawa głosu w zakresie zarządzania DAO.","tr":"Köprü ücretlerinin %0,25'i katkıda bulunanlara orantılı olarak yeniden dağıtılır. Katkıda bulunanlar aynı zamanda DAO yönetim oy haklarını da alırlar.","ar":"يتم إعادة توزيع 0.25% من رسوم الجسر بالتناسب على المساهمين. يحصل المساهمون أيضًا على حقوق التصويت لحوكمة DAO.","hi":"ब्रिज शुल्क का 0.25% योगदानकर्ताओं को आनुपातिक रूप से पुनर्वितरित किया जाता है। योगदानकर्ताओं को डीएओ शासन मतदान अधिकार भी प्राप्त होते हैं।","bn":"ব্রিজের ফি এর 0.25% অবদানকারীদের জন্য যথাক্রমে পুনরায় বিতরণ করা হয়। অবদানকারীরাও DAO গভর্নেন্স ভোটের অধিকার পান।","ur":"پل کی فیس کا 0.25% حصہ کنندگان میں تناسب کے مطابق دوبارہ تقسیم کیا جاتا ہے۔ شراکت داروں کو DAO گورننس کے ووٹنگ کے حقوق بھی ملتے ہیں۔","zh":"0.25% 的过桥费按比例重新分配给贡献者。贡献者还获得 DAO 治理投票权。","zh-TW":"0.25% 的過橋費按比例重新分配給貢獻者。贡献者还获得 DAO 治理投票权。","ja":"ブリッジ手数料の 0.25% が貢献者に比例配分されます。貢献者は DAO ガバナンス投票権も受け取ります。","ko":"브릿지 수수료의 0.25%는 기여자에게 비례하여 재분배됩니다. 기여자는 DAO 거버넌스 투표권도 받습니다.","vi":"0,25% phí bắc cầu được phân phối lại theo tỷ lệ cho những người đóng góp. Những người đóng góp cũng nhận được quyền biểu quyết quản trị DAO.","th":"ค่าธรรมเนียมสะพาน 0.25% จะถูกแบ่งตามสัดส่วนให้กับผู้มีส่วนร่วม ผู้ร่วมให้ข้อมูลยังได้รับสิทธิ์ในการลงคะแนนเสียงในการกำกับดูแลของ DAO","id":"0,25% biaya jembatan didistribusikan kembali secara prorata kepada kontributor. Kontributor juga menerima hak suara tata kelola DAO.","ms":"0.25% daripada yuran jambatan diagihkan semula secara pro-rata kepada pencarum. Penyumbang juga menerima hak mengundi tadbir urus DAO.","tl":"Ang 0.25% ng mga bayarin sa tulay ay muling ibinahagi nang pro-rata sa mga nag-aambag. Ang mga nag-aambag ay tumatanggap din ng mga karapatan sa pagboto sa pamamahala ng DAO.","sv":"0,25 % av bryggavgifterna omfördelas pro rata till bidragsgivare. Bidragsgivare får också rösträtt för DAO-styrning."},"A proposal for community review.":{"es":"Una propuesta para la revisión comunitaria.","pt":"Uma proposta para revisão da comunidade.","fr":"Une proposition pour examen communautaire.","de":"Ein Vorschlag zur Community-Überprüfung.","it":"Una proposta per la revisione comunitaria.","nl":"Een voorstel voor gemeenschapsbeoordeling.","ru":"Предложение на рассмотрение сообщества.","uk":"Пропозиція на розгляд спільноти.","pl":"Propozycja przeglądu społeczności.","tr":"Topluluk incelemesi için bir öneri.","ar":"اقتراح لمراجعة المجتمع.","hi":"सामुदायिक समीक्षा के लिए एक प्रस्ताव.","bn":"সম্প্রদায় পর্যালোচনা জন্য একটি প্রস্তাব.","ur":"کمیونٹی پر نظرثانی کی تجویز۔","zh":"供社区审查的提案。","zh-TW":"供社區審查的提案。","ja":"コミュニティレビューの提案。","ko":"커뮤니티 검토를 위한 제안입니다.","vi":"Một đề xuất để cộng đồng xem xét.","th":"ข้อเสนอสำหรับการทบทวนชุมชน","id":"Sebuah proposal untuk tinjauan komunitas.","ms":"Cadangan untuk semakan komuniti.","tl":"Isang panukala para sa pagsusuri ng komunidad.","sv":"Ett förslag till samhällsgranskning."},"Angel DAO":{"es":"Angel DAO","pt":"Angel DAO","fr":"Angel DAO","de":"Angel DAO","it":"Angel DAO","nl":"Angel DAO","ru":"Angel DAO","uk":"Angel DAO","pl":"Angel DAO","tr":"Angel DAO","ar":"Angel DAO","hi":"Angel DAO","bn":"Angel DAO","ur":"Angel DAO","zh":"Angel DAO","zh-TW":"Angel DAO","ja":"Angel DAO","ko":"Angel DAO","vi":"Angel DAO","th":"Angel DAO","id":"Angel DAO","ms":"Angel DAO","tl":"Angel DAO","sv":"Angel DAO"},"Back to Quantum Gate":{"es":"Volver a Quantum Gate","pt":"Voltar para Quantum Gate","fr":"Retour à Quantum Gate","de":"Zurück zu Quantum Gate","it":"Torna a Quantum Gate","nl":"Terug naar Quantum Gate","ru":"Вернуться к Quantum Gate","uk":"Назад до Quantum Gate","pl":"Powrót do Quantum Gate","tr":"Quantum Gate'e geri dön","ar":"العودة إلى Quantum Gate","hi":"Quantum Gate पर वापस जाएं","bn":"Quantum Gate-এ ফিরে যান","ur":"Quantum Gate پر واپس","zh":"返回Quantum Gate","zh-TW":"回Quantum Gate","ja":"Quantum Gateに戻る","ko":"Quantum Gate로 돌아가기","vi":"Quay lại Quantum Gate","th":"กลับไปที่ Quantum Gate","id":"Kembali ke Quantum Gate","ms":"Kembali ke Quantum Gate","tl":"Bumalik sa Quantum Gate","sv":"Tillbaka till Quantum Gate"},"Bridge fees and voting":{"es":"Tarifas puente y votación","pt":"Taxas de ponte e votação","fr":"Frais de transition et vote","de":"Brückengebühren und Abstimmung","it":"Commissioni ponte e voto","nl":"Bruggelden en stemmen","ru":"Сборы за мост и голосование","uk":"Перехідні збори та голосування","pl":"Opłaty pomostowe i głosowanie","tr":"Köprü ücretleri ve oylama","ar":"رسوم الجسر والتصويت","hi":"ब्रिज शुल्क और मतदान","bn":"সেতু ফি এবং ভোটিং","ur":"پل کی فیس اور ووٹنگ","zh":"过桥费和投票","zh-TW":"過橋費和投票","ja":"ブリッジ手数料と投票","ko":"브릿지 수수료 및 투표","vi":"Phí bắc cầu và bỏ phiếu","th":"ค่าธรรมเนียมสะพานและการลงคะแนนเสียง","id":"Biaya jembatan dan pemungutan suara","ms":"Yuran jambatan dan pengundian","tl":"Mga bayarin sa tulay at pagboto","sv":"Bridgeavgifter och röstning"},"Buy and Sell, blank first":{"es":"Compra y vende, en blanco primero","pt":"Compre e venda, em branco primeiro","fr":"Acheter et vendre, vide d'abord","de":"Kaufen und verkaufen, zuerst leer","it":"Compra e vendi, prima vuoto","nl":"Koop en verkoop, eerst blanco","ru":"Купите и продайте, сначала пустое поле","uk":"Купуйте та продавайте, спочатку пусте","pl":"Kupuj i sprzedawaj, najpierw puste","tr":"Alış ve Satış, önce boş","ar":"شراء وبيع، فارغة أولا","hi":"खरीदें और बेचें, पहले खाली करें","bn":"ক্রয় এবং বিক্রয়, আগে ফাঁকা","ur":"خرید و فروخت، پہلے خالی","zh":"买卖，先空白","zh-TW":"買賣，先空白","ja":"売買、最初は空白","ko":"구매 및 판매, 먼저 공백","vi":"Mua và Bán, để trống đầu tiên","th":"ซื้อและขาย ว่างเปล่าก่อน","id":"Jual Beli, kosongkan dulu","ms":"Beli dan Jual, kosongkan dahulu","tl":"Buy and Sell, blangko muna","sv":"Köp och sälj, blank först"},"Buy opens blank, with the token or contract address box first. Paste an address and the chain is detected, and a connected wallet can set its chain too. A token you picked on Bridge carries into Buy and Sell. Sell works the same way in reverse.":{"es":"Comprar se abre en blanco, con el cuadro de dirección del contrato o del token primero. Pegue una dirección y se detectará la cadena, y una billetera conectada también podrá configurar su cadena. Un token que eligió en Bridge se transfiere a Compra y Venta. Vender funciona de la misma manera a la inversa.","pt":"A compra abre em branco, com a caixa de token ou endereço do contrato primeiro. Cole um endereço e a cadeia será detectada, e uma carteira conectada também poderá definir sua cadeia. Um token que você escolheu no Bridge é levado para compra e venda. Vender funciona da mesma maneira ao contrário.","fr":"L'achat s'ouvre en blanc, avec la case du jeton ou de l'adresse du contrat en premier. Collez une adresse et la chaîne est détectée, et un portefeuille connecté peut également définir sa chaîne. Un jeton que vous avez choisi sur Bridge est transféré dans l'achat et la vente. La vente fonctionne de la même manière en sens inverse.","de":"„Kauf“ wird leer geöffnet, mit dem Feld „Token“ oder „Vertragsadresse“ zuerst. Fügen Sie eine Adresse ein und die Kette wird erkannt, und ein verbundenes Wallet kann seine Kette ebenfalls festlegen. Ein Token, den Sie auf Bridge ausgewählt haben, wird in „Kaufen“ und „Verkaufen“ übernommen. Der Verkauf funktioniert umgekehrt genauso.","it":"Acquista si apre vuoto, con prima la casella del token o dell'indirizzo del contratto. Incolla un indirizzo e la catena verrà rilevata e anche un portafoglio connesso potrà impostare la propria catena. Un token che hai scelto su Bridge viene trasferito in Acquista e Vendi. La vendita funziona allo stesso modo al contrario.","nl":"Koop opent blanco, met eerst het token- of contractadresvak. Plak een adres en de keten wordt gedetecteerd, en een aangesloten portemonnee kan ook zijn keten instellen. Een token dat je op Bridge hebt gekozen, geldt voor kopen en verkopen. Verkopen werkt op dezelfde manier, omgekeerd.","ru":"Покупка открывается пустой, с полем адреса токена или контракта. Вставьте адрес, и цепочка будет обнаружена, и подключенный кошелек тоже сможет установить свою цепочку. Токен, который вы выбрали на Bridge, переносится в режим покупки и продажи. Продажа работает таким же образом и в обратном порядке.","uk":"Купівля відкривається порожньою, спочатку в полі адреси токена або контракту. Вставте адресу, і ланцюжок буде виявлено, і підключений гаманець також може встановити свій ланцюжок. Жетон, який ви вибрали на Bridge, переносить у Buy and Sell. Продаж працює так само у зворотному порядку.","pl":"Kup otwiera się puste, z polem tokena lub adresu umowy jako pierwsze. Wklej adres, a łańcuch zostanie wykryty, a podłączony portfel również będzie mógł ustawić swój łańcuch. Żeton, który wybrałeś na Bridge, przenosi się do Kupna i Sprzedaży. Sprzedaż działa w ten sam sposób, w odwrotnej kolejności.","tr":"Satın alma, önce belirteç veya sözleşme adresi kutusu olacak şekilde boş açılır. Bir adres yapıştırdığınızda zincir algılanır ve bağlı bir cüzdan da zincirini ayarlayabilir. Bridge'de seçtiğiniz bir token Alış ve Satışa taşınır. Satış tersten de aynı şekilde çalışır.","ar":"يتم فتح الشراء فارغًا، مع ظهور مربع عنوان الرمز المميز أو العقد أولاً. الصق عنوانًا وسيتم اكتشاف السلسلة، ويمكن للمحفظة المتصلة تعيين سلسلتها أيضًا. الرمز المميز الذي اخترته على Bridge ينتقل إلى الشراء والبيع. البيع يعمل بنفس الطريقة في الاتجاه المعاكس.","hi":"खरीदें पहले टोकन या अनुबंध पता बॉक्स के साथ खाली खुलता है। एक पता चिपकाएँ और चेन का पता चल जाएगा, और एक कनेक्टेड वॉलेट भी अपनी चेन सेट कर सकता है। ब्रिज पर आपके द्वारा चुना गया टोकन खरीदने और बेचने में काम आता है। बेचना विपरीत तरीके से ही काम करता है।","bn":"প্রথমে টোকেন বা চুক্তির ঠিকানা বক্স সহ কিনুন ফাঁকা খোলে। একটি ঠিকানা আটকান এবং চেইন সনাক্ত করা হয়, এবং একটি সংযুক্ত ওয়ালেট তার চেইনও সেট করতে পারে। ব্রিজে আপনার বাছাই করা একটি টোকেন ক্রয় এবং বিক্রয়ের মধ্যে বহন করে। বিক্রি একই ভাবে বিপরীতভাবে কাজ করে।","ur":"پہلے ٹوکن یا کنٹریکٹ ایڈریس باکس کے ساتھ خالی جگہ خریدیں۔ ایک پتہ چسپاں کریں اور زنجیر کا پتہ چل جائے، اور ایک جڑا ہوا پرس اپنی زنجیر بھی ترتیب دے سکتا ہے۔ ایک ٹوکن جو آپ نے برج پر اٹھایا ہے وہ خرید و فروخت میں لے جاتا ہے۔ فروخت اسی طرح ریورس میں کام کرتا ہے۔","zh":"“购买”打开时是空白的，首先是代币或合约地址框。粘贴地址并检测到链，连接的钱包也可以设置其链。您在 Bridge 上选择的代币可用于买入和卖出。卖出的原理与此相反。","zh-TW":"「購買」打開時是空白的，首先是代幣或合約地址框。貼上地址並偵測到鏈，連接的錢包也可以設置其鏈。您在 Bridge 上選擇的代幣可用於買入和賣出。卖出的原理与此相反。","ja":"「購入」は空白で開き、最初にトークンまたはコントラクトのアドレスボックスが表示されます。アドレスを貼り付けるとチェーンが検出され、接続されているウォレットもチェーンを設定できます。 Bridge で選んだトークンは売買に持ち込まれます。売りは逆の場合も同様に機能します。","ko":"Buy는 토큰 또는 계약 주소 상자가 먼저 표시된 공백으로 열립니다. 주소를 붙여넣으면 체인이 감지되고, 연결된 지갑에서도 체인을 설정할 수 있습니다. Bridge에서 선택한 토큰은 구매 및 판매에 적용됩니다. Sell은 반대의 경우에도 동일한 방식으로 작동합니다.","vi":"Mua mở ra để trống, trước tiên có mã thông báo hoặc hộp địa chỉ hợp đồng. Dán một địa chỉ và chuỗi sẽ được phát hiện và ví được kết nối cũng có thể thiết lập chuỗi của nó. Mã thông báo bạn đã chọn trên Bridge sẽ được đưa vào Mua và Bán. Bán hoạt động theo cách tương tự ngược lại.","th":"Buy เปิดช่องว่าง โดยใส่โทเค็นหรือกล่องที่อยู่สัญญาก่อน วางที่อยู่และตรวจพบห่วงโซ่ และกระเป๋าเงินที่เชื่อมต่อก็สามารถตั้งค่าห่วงโซ่ได้เช่นกัน โทเค็นที่คุณเลือกบน Bridge จะนำไปซื้อและขาย การขายทำงานในลักษณะเดียวกันในทางกลับกัน","id":"Beli dibuka kosong, dengan kotak alamat token atau kontrak terlebih dahulu. Tempelkan alamat dan rantainya terdeteksi, dan dompet yang terhubung dapat mengatur rantainya juga. Token yang Anda pilih di Bridge dibawa ke Beli dan Jual. Jual bekerja dengan cara yang sama secara terbalik.","ms":"Beli dibuka kosong, dengan kotak alamat token atau kontrak dahulu. Tampal alamat dan rantaian dikesan, dan dompet yang disambungkan juga boleh menetapkan rantainya. Token yang anda pilih pada Bridge membawa masuk ke dalam Beli dan Jual. Jual berfungsi dengan cara yang sama secara terbalik.","tl":"Blanko ang bukas na Bilhin, na may token o kahon ng address ng kontrata muna. Mag-paste ng address at matukoy ang chain, at maitatakda din ng konektadong wallet ang chain nito. Ang isang token na iyong pinili sa Bridge ay dinadala sa Buy and Sell. Ang pagbebenta ay gumagana sa parehong paraan sa kabaligtaran.","sv":"Köp öppnas tomt, med token eller kontraktsadressrutan först. Klistra in en adress och kedjan upptäcks, och en ansluten plånbok kan också ställa in sin kedja. En token du valde på Bridge tar med i Köp och Sälj. Sälj fungerar på samma sätt omvänt."},"Choose a tour":{"es":"Elige un recorrido","pt":"Escolha um passeio","fr":"Choisissez une visite","de":"Wählen Sie eine Tour","it":"Scegli un tour","nl":"Kies een rondleiding","ru":"Выбрать тур","uk":"Виберіть тур","pl":"Wybierz wycieczkę","tr":"Bir tur seçin","ar":"اختر جولة","hi":"एक भ्रमण चुनें","bn":"একটি সফর চয়ন করুন","ur":"ٹور کا انتخاب کریں۔","zh":"选择旅行团","zh-TW":"選擇旅行團","ja":"ツアーを選択してください","ko":"투어를 선택하세요","vi":"Chọn chuyến tham quan","th":"เลือกทัวร์","id":"Pilih tur","ms":"Pilih lawatan","tl":"Pumili ng tour","sv":"Välj en tur"},"Close tour":{"es":"Cerrar recorrido","pt":"Fechar tour","fr":"Fermer la visite","de":"Rundgang schließen","it":"Chiudi giro","nl":"Rondleiding sluiten","ru":"Закрыть тур","uk":"Закрити тур","pl":"Zamknij wycieczkę","tr":"Turu kapat","ar":"جولة قريبة","hi":"दौरा बंद करें","bn":"বন্ধ সফর","ur":"ٹور بند کریں۔","zh":"近距离游览","zh-TW":"近距離遊覽","ja":"ツアーを閉じる","ko":"둘러보기 닫기","vi":"Đóng chuyến tham quan","th":"ปิดทัวร์","id":"Tutup tur","ms":"Tutup lawatan","tl":"Isara ang paglilibot","sv":"Nära rundtur"},"Counts per chain — no price tags, just location.":{"es":"Cuenta por cadena: sin etiquetas de precio, solo ubicación.","pt":"Contagens por rede – sem etiquetas de preço, apenas localização.","fr":"Nombre par chaîne – pas d’étiquette de prix, juste l’emplacement.","de":"Zählt pro Kette – keine Preisschilder, nur Standort.","it":"Conta per catena: nessun cartellino del prezzo, solo posizione.","nl":"Tellingen per keten – geen prijskaartjes, alleen locatie.","ru":"Учитывается в каждой цепочке — никаких ценников, только местоположение.","uk":"Розраховується на мережу — без цінників, лише розташування.","pl":"Liczba na łańcuch — bez metek z cenami, tylko lokalizacja.","tr":"Zincir başına sayılır; fiyat etiketi yoktur, yalnızca konum vardır.","ar":"يتم احتسابها لكل سلسلة - لا توجد علامات أسعار، فقط الموقع.","hi":"प्रति श्रृंखला गिनती - कोई मूल्य टैग नहीं, केवल स्थान।","bn":"প্রতি চেইন গণনা - কোন মূল্য ট্যাগ নেই, শুধু অবস্থান।","ur":"شمار فی چین - کوئی قیمت ٹیگ نہیں، صرف مقام۔","zh":"每个连锁店的计数 — 没有价格标签，只有位置。","zh-TW":"每個連鎖店的計數 — 沒有價格標籤，只有位置。","ja":"チェーンごとのカウント — 値札はなく、場所のみです。","ko":"체인당 개수 — 가격표는 없고 위치만 표시됩니다.","vi":"Số lượng trên mỗi chuỗi — không có thẻ giá, chỉ có vị trí.","th":"จำนวนต่อห่วงโซ่ — ไม่มีป้ายราคา มีเพียงสถานที่ตั้ง","id":"Dihitung per rantai — tanpa label harga, hanya lokasi.","ms":"Kiraan setiap rantai — tiada tanda harga, hanya lokasi.","tl":"Nagbibilang sa bawat chain — walang mga tag ng presyo, lokasyon lamang.","sv":"Antal per kedja — inga prislappar, bara plats."},"Each contributor registers a wallet to receive funds, so payouts go to the wallet they chose.":{"es":"Cada contribuyente registra una billetera para recibir fondos, por lo que los pagos van a la billetera que eligió.","pt":"Cada contribuidor registra uma carteira para receber fundos, então os pagamentos vão para a carteira escolhida.","fr":"Chaque contributeur enregistre un portefeuille pour recevoir des fonds, afin que les paiements soient versés au portefeuille qu'il a choisi.","de":"Jeder Mitwirkende registriert ein Wallet, um Gelder zu erhalten, sodass die Auszahlungen an das von ihm gewählte Wallet erfolgen.","it":"Ogni contributore registra un portafoglio per ricevere fondi, quindi i pagamenti vanno al portafoglio che ha scelto.","nl":"Elke bijdrager registreert een portemonnee om geld te ontvangen, dus uitbetalingen gaan naar de portemonnee die hij of zij heeft gekozen.","ru":"Каждый вкладчик регистрирует кошелек для получения средств, поэтому выплаты поступают на выбранный им кошелек.","uk":"Кожен учасник реєструє гаманець для отримання коштів, тому виплати надходять на гаманець, який він вибрав.","pl":"Każdy płatnik rejestruje portfel, aby otrzymywać środki, więc wypłaty trafiają do wybranego przez niego portfela.","tr":"Katkıda bulunan her kişi, fon almak için bir cüzdan kaydeder, böylece ödemeler seçtikleri cüzdana gider.","ar":"يقوم كل مساهم بتسجيل محفظة لتلقي الأموال، لذلك تذهب العوائد إلى المحفظة التي اختاروها.","hi":"प्रत्येक योगदानकर्ता धन प्राप्त करने के लिए एक वॉलेट पंजीकृत करता है, इसलिए भुगतान उनके द्वारा चुने गए वॉलेट में जाता है।","bn":"প্রত্যেক অবদানকারী তহবিল পাওয়ার জন্য একটি ওয়ালেট নিবন্ধন করে, তাই পেআউটগুলি তাদের বেছে নেওয়া ওয়ালেটে যায়।","ur":"ہر تعاون کنندہ فنڈز وصول کرنے کے لیے ایک بٹوے کو رجسٹر کرتا ہے، اس لیے ادائیگیاں اس پرس میں جاتی ہیں جسے انھوں نے منتخب کیا ہے۔","zh":"每个贡献者都会注册一个钱包来接收资金，因此付款会存入他们选择的钱包。","zh-TW":"每個貢獻者都會註冊一個錢包來接收資金，因此付款會存入他們選擇的錢包。","ja":"各寄稿者は資金を受け取るためのウォレットを登録するため、支払いは選択したウォレットに送られます。","ko":"각 기여자는 자금을 받기 위해 지갑을 등록하므로 지불금은 선택한 지갑으로 전달됩니다.","vi":"Mỗi người đóng góp đăng ký một ví để nhận tiền, do đó, khoản thanh toán sẽ được chuyển đến ví họ đã chọn.","th":"ผู้ร่วมให้ข้อมูลแต่ละคนลงทะเบียนกระเป๋าเงินเพื่อรับเงิน ดังนั้นการจ่ายเงินจะถูกส่งไปยังกระเป๋าเงินที่พวกเขาเลือก","id":"Setiap kontributor mendaftarkan dompet untuk menerima dana, sehingga pembayaran masuk ke dompet yang mereka pilih.","ms":"Setiap penyumbang mendaftarkan dompet untuk menerima dana, jadi pembayaran pergi ke dompet yang mereka pilih.","tl":"Ang bawat kontribyutor ay nagrerehistro ng wallet upang makatanggap ng mga pondo, kaya ang mga payout ay mapupunta sa wallet na kanilang pinili.","sv":"Varje bidragsgivare registrerar en plånbok för att ta emot pengar, så utbetalningarna går till den plånbok de valt."},"Eight worlds, one route":{"es":"Ocho mundos, una ruta","pt":"Oito mundos, uma rota","fr":"Huit mondes, une route","de":"Acht Welten, eine Route","it":"Otto mondi, una strada","nl":"Acht werelden, één route","ru":"Восемь миров, один маршрут","uk":"Вісім світів, один маршрут","pl":"Osiem światów, jedna trasa","tr":"Sekiz dünya, tek rota","ar":"ثمانية عوالم، طريق واحد","hi":"आठ लोक, एक मार्ग","bn":"আট পৃথিবী, এক পথ","ur":"آٹھ دنیا، ایک راستہ","zh":"八个世界，一条路线","zh-TW":"八個世界，一條路線","ja":"8つの世界、1つのルート","ko":"여덟 개의 세계, 하나의 길","vi":"Tám thế giới, một con đường","th":"แปดโลกหนึ่งเส้นทาง","id":"Delapan dunia, satu rute","ms":"Lapan dunia, satu laluan","tl":"Walong mundo, isang ruta","sv":"Åtta världar, en väg"},"Flight Certified — Ready to Leap!":{"es":"Certificado de vuelo: ¡listo para dar el salto!","pt":"Voo Certificado – Pronto para Saltar!","fr":"Vol certifié – Prêt à sauter !","de":"Flugzertifiziert – Bereit zum Sprung!","it":"Certificato di volo: pronto a saltare!","nl":"Vluchtgecertificeerd - klaar om te springen!","ru":"Сертифицирован для полетов — готов к прыжку!","uk":"Сертифікований політ — готовий до стрибка!","pl":"Certyfikat lotu — gotowy do skoku!","tr":"Uçuş Sertifikalı — Atlamaya Hazır!","ar":"شهادة طيران - جاهز للقفز!","hi":"उड़ान प्रमाणित - छलांग लगाने के लिए तैयार!","bn":"ফ্লাইট সার্টিফাইড — লাফ দিতে প্রস্তুত!","ur":"فلائٹ سرٹیفائیڈ — چھلانگ لگانے کے لیے تیار!","zh":"飞行认证——准备飞跃！","zh-TW":"飛行認證－準備飛躍！","ja":"フライト認定済み — 飛躍の準備完了!","ko":"비행 인증 — 도약할 준비가 되었습니다!","vi":"Chứng nhận chuyến bay - Sẵn sàng để nhảy vọt!","th":"ได้รับการรับรองการบิน — พร้อมที่จะก้าวกระโดด!","id":"Bersertifikat Penerbangan — Siap Melompat!","ms":"Penerbangan Diperakui — Bersedia untuk Melompat!","tl":"Flight Certified — Handa nang Tumalon!","sv":"Flygcertifierad — redo att hoppa!"},"Flight certified.":{"es":"Vuelo certificado.","pt":"Voo certificado.","fr":"Vol certifié.","de":"Flugzertifiziert.","it":"Certificato di volo.","nl":"Vlucht gecertificeerd.","ru":"Сертифицированный полет.","uk":"Льотно-сертифікований.","pl":"Certyfikat lotu.","tr":"Uçuş sertifikalı.","ar":"الطيران معتمد.","hi":"उड़ान प्रमाणित.","bn":"ফ্লাইট প্রত্যয়িত।","ur":"پرواز کی تصدیق۔","zh":"飞行认证。","zh-TW":"飛行認證。","ja":"飛行認定済み。","ko":"비행 인증을 받았습니다.","vi":"Chuyến bay được chứng nhận","th":"ได้รับการรับรองเที่ยวบิน","id":"Bersertifikat penerbangan.","ms":"Penerbangan disahkan.","tl":"Sertipikadong flight.","sv":"Flygcertifierad."},"Live orbital map":{"es":"Mapa orbital en vivo","pt":"Mapa orbital ao vivo","fr":"Carte orbitale en direct","de":"Live-Orbitalkarte","it":"Mappa orbitale in tempo reale","nl":"Live orbitale kaart","ru":"Живая орбитальная карта","uk":"Жива орбітальна карта","pl":"Mapa orbity na żywo","tr":"Canlı yörünge haritası","ar":"خريطة مدارية حية","hi":"लाइव कक्षीय मानचित्र","bn":"লাইভ অরবিটাল মানচিত্র","ur":"لائیو مداری نقشہ","zh":"实时轨道图","zh-TW":"即時軌道圖","ja":"ライブ軌道図","ko":"실시간 궤도 지도","vi":"Bản đồ quỹ đạo trực tiếp","th":"แผนที่วงโคจรสด","id":"Peta orbit langsung","ms":"Peta orbit langsung","tl":"Live na orbital na mapa","sv":"Live orbital karta"},"Main Console":{"es":"Consola principal","pt":"Consola Principal","fr":"Console principale","de":"Hauptkonsole","it":"Consolle principale","nl":"Hoofdconsole","ru":"Основная консоль","uk":"Головна консоль","pl":"Konsola główna","tr":"Ana Konsol","ar":"وحدة التحكم الرئيسية","hi":"मुख्य कंसोल","bn":"প্রধান কনসোল","ur":"مین کنسول","zh":"主控制台","zh-TW":"主控制台","ja":"メインコンソール","ko":"메인 콘솔","vi":"Bảng điều khiển chính","th":"คอนโซลหลัก","id":"Konsol Utama","ms":"Konsol Utama","tl":"Pangunahing Console","sv":"Huvudkonsol"},"Main Gate":{"es":"Puerta principal","pt":"Portão Principal","fr":"Porte principale","de":"Haupttor","it":"Cancello principale","nl":"Hoofdpoort","ru":"Главные ворота","uk":"Головні ворота","pl":"Główna Brama","tr":"Ana Kapı","ar":"البوابة الرئيسية","hi":"फाटक","bn":"প্রধান ফটক","ur":"مین گیٹ","zh":"正门","zh-TW":"正門","ja":"正門","ko":"정문","vi":"Cổng chính","th":"ประตูหลัก","id":"Gerbang Utama","ms":"Pintu Utama","tl":"Pangunahing Gate","sv":"Huvudporten"},"Main Gate complete":{"es":"Puerta principal completa","pt":"Portão Principal concluído","fr":"Porte principale terminée","de":"Haupttor fertiggestellt","it":"Cancello principale completato","nl":"Hoofdpoort voltooid","ru":"Главные ворота завершены","uk":"Головні ворота готові","pl":"Brama Główna gotowa","tr":"Ana Kapı tamamlandı","ar":"البوابة الرئيسية كاملة","hi":"मुख्य द्वार पूर्ण","bn":"মেইন গেট সম্পূর্ণ","ur":"مین گیٹ مکمل","zh":"正门完成","zh-TW":"正門完成","ja":"正門完成","ko":"메인 게이트 완료","vi":"Cổng chính hoàn thiện","th":"ประตูหลักเสร็จสมบูรณ์","id":"Gerbang Utama selesai","ms":"Pintu Utama siap","tl":"Kumpleto na ang Main Gate","sv":"Huvudporten klar"},"Mission Control can focus on one token. Choose any of the 13 listed tokens, or paste a token address, and the planetary view scopes to that token.":{"es":"Mission Control puede centrarse en una ficha. Elija cualquiera de los 13 tokens enumerados o pegue una dirección de token y la vista planetaria se aplica a ese token.","pt":"O Controle da Missão pode se concentrar em um token. Escolha qualquer um dos 13 tokens listados ou cole um endereço de token e a visão planetária se concentra nesse token.","fr":"Mission Control peut se concentrer sur un seul jeton. Choisissez l'un des 13 jetons répertoriés ou collez une adresse de jeton et la vue planétaire s'étend à ce jeton.","de":"Mission Control kann sich auf einen Token konzentrieren. Wählen Sie einen der 13 aufgelisteten Token aus oder fügen Sie eine Token-Adresse ein, und die Planetenansicht erstreckt sich auf diesen Token.","it":"Il controllo missione può concentrarsi su un token. Scegli uno qualsiasi dei 13 token elencati o incolla l'indirizzo di un token e la vista planetaria si estende a quel token.","nl":"Mission Control kan zich op één token concentreren. Kies een van de 13 vermelde tokens, of plak een tokenadres, en de planetaire weergave reikt naar dat token.","ru":"Центр управления полетами может сосредоточиться на одном жетоне. Выберите любой из 13 перечисленных токенов или вставьте адрес токена, и панорама планеты перейдет к этому жетону.","uk":"Контроль місії може зосередитися на одному жетоні. Виберіть будь-який із 13 перелічених токенів або вставте адресу токена, і планетарний перегляд охопить цей токен.","pl":"Kontrola Misji może skupić się na jednym żetonie. Wybierz dowolny z 13 wymienionych tokenów lub wklej adres tokena i zakres widoku planetarnego do tego tokena.","tr":"Görev Kontrolü tek bir jetona odaklanabilir. Listelenen 13 jetondan herhangi birini seçin veya bir jeton adresini ve gezegensel görünüm kapsamlarını bu jetona yapıştırın.","ar":"يمكن لوحدة التحكم في المهمة التركيز على رمز واحد. اختر أيًا من الرموز المميزة الثلاثة عشر المدرجة، أو الصق عنوان الرمز المميز، وسيشمل نطاق العرض الكوكبي هذا الرمز المميز.","hi":"मिशन नियंत्रण एक टोकन पर ध्यान केंद्रित कर सकता है। सूचीबद्ध 13 टोकन में से कोई भी चुनें, या उस टोकन पर एक टोकन पता और ग्रहीय दृश्य क्षेत्र चिपकाएँ।","bn":"মিশন কন্ট্রোল একটি টোকেনে ফোকাস করতে পারে। তালিকাভুক্ত 13টি টোকেনের যেকোনো একটি বেছে নিন, অথবা একটি টোকেন ঠিকানা পেস্ট করুন এবং সেই টোকেনে গ্রহের ভিউ স্কোপ করুন।","ur":"مشن کنٹرول ایک ٹوکن پر توجہ مرکوز کر سکتا ہے۔ 13 درج کردہ ٹوکنز میں سے کسی ایک کا انتخاب کریں، یا ایک ٹوکن ایڈریس چسپاں کریں، اور اس ٹوکن پر سیاروں کے نظارے کی گنجائش موجود ہے۔","zh":"任务控制可以专注于一个令牌。选择列出的 13 个代币中的任意一个，或粘贴代币地址以及该代币的行星视图范围。","zh-TW":"任務控制可以專注於一個令牌。選擇列出的 13 個代幣中的任意一個，或貼上代幣地址以及該代幣的行星視圖範圍。","ja":"Mission Control は 1 つのトークンに集中できます。リストされている 13 個のトークンのいずれかを選択するか、トークン アドレスを貼り付けると、プラネタリー ビューのスコープがそのトークンに設定されます。","ko":"Mission Control은 하나의 토큰에 집중할 수 있습니다. 나열된 13개의 토큰 중 하나를 선택하거나 토큰 주소와 행성 뷰 범위를 해당 토큰에 붙여넣습니다.","vi":"Kiểm soát nhiệm vụ có thể tập trung vào một mã thông báo. Chọn bất kỳ trong số 13 mã thông báo được liệt kê hoặc dán địa chỉ mã thông báo và phạm vi chế độ xem hành tinh cho mã thông báo đó.","th":"Mission Control สามารถมุ่งเน้นไปที่โทเค็นเดียว เลือกโทเค็นใด ๆ จาก 13 รายการหรือวางที่อยู่โทเค็นและขอบเขตมุมมองของดาวเคราะห์ไปยังโทเค็นนั้น","id":"Kontrol Misi dapat fokus pada satu token. Pilih salah satu dari 13 token yang terdaftar, atau tempelkan alamat token, dan tampilan planet akan mencakup token tersebut.","ms":"Kawalan Misi boleh menumpukan pada satu token. Pilih mana-mana daripada 13 token yang disenaraikan, atau tampalkan alamat token, dan skop paparan planet kepada token itu.","tl":"Ang Mission Control ay maaaring tumuon sa isang token. Pumili ng alinman sa 13 nakalistang token, o mag-paste ng token address, at sumasaklaw ang planetary view sa token na iyon.","sv":"Mission Control kan fokusera på en token. Välj någon av de 13 listade tokens, eller klistra in en token-adress, och planetvyn omfångar till den token."},"Mission Control complete":{"es":"Control de misión completado","pt":"Controle da Missão concluído","fr":"Contrôle de mission terminé","de":"Mission Control abgeschlossen","it":"Controllo missione completato","nl":"Missiecontrole voltooid","ru":"Управление миссией завершено","uk":"Контроль місії завершено","pl":"Kontrola misji zakończona","tr":"Görev Kontrolü tamamlandı","ar":"السيطرة على المهمة كاملة","hi":"मिशन नियंत्रण पूरा हुआ","bn":"মিশন নিয়ন্ত্রণ সম্পূর্ণ","ur":"مشن کنٹرول مکمل","zh":"任务控制完成","zh-TW":"任務控製完成","ja":"ミッションコントロール完了","ko":"미션 컨트롤 완료","vi":"Kiểm soát nhiệm vụ hoàn thành","th":"การควบคุมภารกิจเสร็จสมบูรณ์","id":"Kontrol Misi selesai","ms":"Kawalan Misi selesai","tl":"Kumpleto na ang Mission Control","sv":"Mission Control klar"},"Next stop: Angel DAO.":{"es":"Próxima parada: Angel DAO.","pt":"Próxima parada: Angel DAO.","fr":"Prochain arrêt : Angel DAO.","de":"Nächster Halt: Angel DAO.","it":"Prossima fermata: Angel DAO.","nl":"Volgende stop: Angel DAO.","ru":"Следующая остановка: Angel DAO.","uk":"Наступна зупинка: Angel DAO.","pl":"Następny przystanek: Angel DAO.","tr":"Sonraki durak: Angel DAO.","ar":"المحطة التالية: Angel DAO.","hi":"अगला पड़ाव: Angel DAO।","bn":"পরবর্তী স্টপ: Angel DAO।","ur":"اگلا اسٹاپ: Angel DAO۔","zh":"下一站：Angel DAO。","zh-TW":"下一站：Angel DAO。","ja":"次の目的地はAngel DAO です。","ko":"다음 정거장: Angel DAO.","vi":"Điểm dừng tiếp theo: Angel DAO.","th":"สถานีต่อไป Angel DAO","id":"Pemberhentian selanjutnya: Angel DAO.","ms":"Perhentian seterusnya: Angel DAO.","tl":"Susunod na hintuan: Angel DAO.","sv":"Nästa stopp: Angel DAO."},"Next stop: the orbital map.":{"es":"Próxima parada: el mapa orbital.","pt":"Próxima parada: o mapa orbital.","fr":"Prochain arrêt : la carte orbitale.","de":"Nächster Halt: die Orbitalkarte.","it":"Prossima fermata: la mappa orbitale.","nl":"Volgende stop: de orbitale kaart.","ru":"Следующая остановка: орбитальная карта.","uk":"Наступна зупинка: орбітальна карта.","pl":"Następny przystanek: mapa orbitalna.","tr":"Sonraki durak: yörünge haritası.","ar":"المحطة التالية: الخريطة المدارية.","hi":"अगला पड़ाव: कक्षीय मानचित्र।","bn":"পরবর্তী স্টপ: অরবিটাল মানচিত্র।","ur":"اگلا اسٹاپ: مداری نقشہ۔","zh":"下一站：轨道图。","zh-TW":"下一站：軌道圖。","ja":"次の目的地は軌道図です。","ko":"다음 정거장: 궤도 지도.","vi":"Điểm dừng tiếp theo: bản đồ quỹ đạo.","th":"จุดต่อไป: แผนที่วงโคจร","id":"Perhentian berikutnya: peta orbit.","ms":"Perhentian seterusnya: peta orbit.","tl":"Susunod na hintuan: ang orbital map.","sv":"Nästa stopp: orbitalkartan."},"Next →":{"es":"Siguiente →","pt":"Próximo →","fr":"Suivant →","de":"Weiter →","it":"Avanti →","nl":"Volgende →","ru":"Далее →","uk":"Далі →","pl":"Dalej →","tr":"Sonraki →","ar":"التالي →","hi":"अगला →","bn":"পরবর্তী →","ur":"اگلا →","zh":"下一页 →","zh-TW":"下一頁 →","ja":"次へ →","ko":"다음 →","vi":"Tiếp theo →","th":"ถัดไป →","id":"Selanjutnya →","ms":"Seterusnya →","tl":"Susunod →","sv":"Nästa →"},"Next: Angel DAO →":{"es":"Siguiente: Angel DAO →","pt":"Próximo: Angel DAO →","fr":"Suivant : Angel DAO →","de":"Weiter: Angel DAO →","it":"Successivo: Angel DAO →","nl":"Volgende: Angel DAO →","ru":"Далее: Angel DAO →","uk":"Далі: Angel DAO →","pl":"Dalej: Angel DAO →","tr":"Sonraki: Angel DAO →","ar":"التالي: Angel DAO →","hi":"अगला: Angel DAO →","bn":"পরবর্তী: Angel DAO →","ur":"اگلا: Angel DAO →","zh":"下一篇：Angel DAO →","zh-TW":"下一篇：Angel DAO →","ja":"次へ: Angel DAO →","ko":"다음: Angel DAO →","vi":"Tiếp theo: Angel DAO →","th":"ถัดไป: Angel DAO →","id":"Berikutnya: Angel DAO →","ms":"Seterusnya: Angel DAO →","tl":"Susunod: Angel DAO →","sv":"Nästa: Angel DAO →"},"Next: Mission Control →":{"es":"Siguiente: Control de misión →","pt":"Próximo: Controle da Missão →","fr":"Suivant : Contrôle de mission →","de":"Weiter: Mission Control →","it":"Successivo: Controllo missione →","nl":"Volgende: Missiecontrole →","ru":"Далее: Центр управления полетами →","uk":"Далі: управління місією →","pl":"Dalej: Kontrola misji →","tr":"Sonraki: Görev Kontrolü →","ar":"التالي: التحكم في المهمة →","hi":"अगला: मिशन नियंत्रण →","bn":"পরবর্তী: মিশন নিয়ন্ত্রণ →","ur":"اگلا: مشن کنٹرول →","zh":"下一页： 任务控制 →","zh-TW":"下一頁： 任務控制 →","ja":"次へ: ミッションコントロール →","ko":"다음: 미션 컨트롤 →","vi":"Tiếp theo: Kiểm soát nhiệm vụ →","th":"ถัดไป: การควบคุมภารกิจ →","id":"Berikutnya: Kontrol Misi →","ms":"Seterusnya: Kawalan Misi →","tl":"Susunod: Kontrol ng Misyon →","sv":"Nästa: Uppdragskontroll →"},"Open community angel raise":{"es":"Crianza de ángel de comunidad abierta","pt":"Aumento anjo da comunidade aberta","fr":"Augmentation de fonds providentiels dans une communauté ouverte","de":"Offene Community-Angel-Erziehung","it":"Sollevamento di angeli a comunità aperta","nl":"Open community-engelverhoging","ru":"Открытое сообщество ангелов поднимает","uk":"Відкрита спільнота ангелів","pl":"Podwyżka aniołów otwartej społeczności","tr":"Açık topluluk meleği yetiştiriyor","ar":"رفع ملاك المجتمع المفتوح","hi":"खुला समुदाय देवदूत बढ़ाएँ","bn":"উন্মুক্ত সম্প্রদায় দেবদূত বাড়াতে","ur":"کھلی کمیونٹی فرشتہ بلند","zh":"开放社区天使融资","zh-TW":"開放社區天使融資","ja":"オープンコミュニティエンジェルレイズ","ko":"오픈 커뮤니티 엔젤 키우기","vi":"Cộng đồng mở nuôi thiên thần","th":"เปิดชุมชนเทวดายก","id":"Peningkatan komunitas malaikat terbuka","ms":"Kebangkitan malaikat komuniti terbuka","tl":"Buksan ang community angel raise","sv":"Öppen gemenskap ängelhöjning"},"Pick a token to inspect":{"es":"Elija una ficha para inspeccionar","pt":"Escolha um token para inspecionar","fr":"Choisissez un jeton à inspecter","de":"Wählen Sie einen Token zur Inspektion aus","it":"Scegli un gettone da ispezionare","nl":"Kies een token om te inspecteren","ru":"Выберите жетон для проверки","uk":"Виберіть жетон для перевірки","pl":"Wybierz token do sprawdzenia","tr":"İncelemek için bir jeton seçin","ar":"اختر رمزًا مميزًا للفحص","hi":"निरीक्षण करने के लिए एक टोकन चुनें","bn":"পরিদর্শন করার জন্য একটি টোকেন বাছুন","ur":"معائنہ کرنے کے لیے ایک ٹوکن چنیں۔","zh":"选择一个令牌进行检查","zh-TW":"選擇一個令牌進行檢查","ja":"検査するトークンを選択してください","ko":"검사할 토큰을 선택하세요.","vi":"Chọn một mã thông báo để kiểm tra","th":"เลือกโทเค็นที่จะตรวจสอบ","id":"Pilih token untuk diperiksa","ms":"Pilih token untuk diperiksa","tl":"Pumili ng token na susuriin","sv":"Välj en token att inspektera"},"Pro-rata share, plus a vote.":{"es":"Participación prorrateada, más un voto.","pt":"Participação proporcional, mais um voto.","fr":"Part au prorata, plus un vote.","de":"Anteiliger Anteil plus Stimme.","it":"Quota pro-rata, più un voto.","nl":"Pro-rata aandeel, plus een stem.","ru":"Пропорциональная доля плюс голосование.","uk":"Пропорційна частка плюс голос.","pl":"Udział proporcjonalny plus głos.","tr":"Orantılı pay artı bir oy.","ar":"حصة تناسبية، بالإضافة إلى التصويت.","hi":"आनुपातिक हिस्सेदारी, साथ ही एक वोट।","bn":"প্রো-রাটা শেয়ার, প্লাস একটি ভোট।","ur":"تناسب کا حصہ، نیز ایک ووٹ۔","zh":"按比例分享，再加上投票权。","zh-TW":"按比例分享，再加上投票權。","ja":"比例配分と投票。","ko":"비례 배분에 투표권을 더한 것입니다.","vi":"Chia sẻ theo tỷ lệ, cộng với một phiếu bầu.","th":"แบ่งตามสัดส่วนบวกหนึ่งเสียง","id":"Bagian pro-rata, ditambah satu suara.","ms":"Perkongsian pro-rata, ditambah undi.","tl":"Pro-rata share, kasama ang isang boto.","sv":"Pro-rata andel plus en röst."},"Registered wallet":{"es":"billetera registrada","pt":"Carteira registrada","fr":"Portefeuille enregistré","de":"Registrierte Geldbörse","it":"Portafoglio registrato","nl":"Geregistreerde portemonnee","ru":"Зарегистрированный кошелек","uk":"Зареєстрований гаманець","pl":"Zarejestrowany portfel","tr":"Kayıtlı cüzdan","ar":"المحفظة المسجلة","hi":"पंजीकृत बटुआ","bn":"নিবন্ধিত মানিব্যাগ","ur":"رجسٹرڈ پرس","zh":"注册钱包","zh-TW":"註冊錢包","ja":"登録済みウォレット","ko":"등록된 지갑","vi":"Ví đã đăng ký","th":"กระเป๋าเงินที่ลงทะเบียน","id":"Dompet terdaftar","ms":"Dompet berdaftar","tl":"Nakarehistrong wallet","sv":"Registrerad plånbok"},"Registered wallet to receive funds.":{"es":"Cartera registrada para recibir fondos.","pt":"Carteira registrada para receber fundos.","fr":"Portefeuille enregistré pour recevoir des fonds.","de":"Registrierte Wallet zum Empfang von Geldern.","it":"Portafoglio registrato per ricevere fondi.","nl":"Geregistreerde portemonnee om geld te ontvangen.","ru":"Зарегистрированный кошелек для получения средств.","uk":"Зареєстрований гаманець для отримання коштів.","pl":"Zarejestrowany portfel do odbioru środków.","tr":"Para almak için kayıtlı cüzdan.","ar":"المحفظة المسجلة لتلقي الأموال.","hi":"धन प्राप्त करने के लिए पंजीकृत वॉलेट।","bn":"তহবিল পেতে নিবন্ধিত ওয়ালেট।","ur":"فنڈز حاصل کرنے کے لیے رجسٹرڈ پرس۔","zh":"注册钱包以接收资金。","zh-TW":"註冊錢包以接收資金。","ja":"資金を受け取るためのウォレットを登録しました。","ko":"자금을 받기 위해 지갑을 등록했습니다.","vi":"Ví đã đăng ký để nhận tiền.","th":"ลงทะเบียนกระเป๋าเงินเพื่อรับเงิน","id":"Dompet terdaftar untuk menerima dana.","ms":"Dompet berdaftar untuk menerima dana.","tl":"Nakarehistrong wallet para makatanggap ng mga pondo.","sv":"Registrerad plånbok för att ta emot pengar."},"Replay narration":{"es":"Repetir narración","pt":"Narração de repetição","fr":"Rejouer la narration","de":"Erzählung wiederholen","it":"Riproduci la narrazione","nl":"Herhaal de vertelling","ru":"Повтор повествования","uk":"Повторити розповідь","pl":"Odtwórz narrację","tr":"Anlatımı tekrar oynat","ar":"إعادة تشغيل السرد","hi":"कथन पुनः चलाएँ","bn":"রিপ্লে বর্ণনা","ur":"ری پلے بیانیہ","zh":"重播旁白","zh-TW":"重播旁白","ja":"リプレイナレーション","ko":"나레이션 다시보기","vi":"Phát lại tường thuật","th":"เล่นซ้ำคำบรรยาย","id":"Putar ulang narasinya","ms":"Main semula penceritaan","tl":"Ulitin ang pagsasalaysay","sv":"Spela om berättelsen"},"Take the tour":{"es":"Haz el recorrido","pt":"Faça o passeio","fr":"Faites le tour","de":"Nehmen Sie an der Tour teil","it":"Fai il giro","nl":"Volg de rondleiding","ru":"Совершите экскурсию","uk":"Здійсніть екскурсію","pl":"Wybierz się na wycieczkę","tr":"Tura katılın","ar":"خذ الجولة","hi":"भ्रमण पर जाएं","bn":"ঘুরে আসুন","ur":"ٹور لیں۔","zh":"参观游览","zh-TW":"參觀遊覽","ja":"ツアーに参加する","ko":"둘러보기","vi":"Đi tham quan","th":"ทัวร์ชม","id":"Ikuti turnya","ms":"Ikuti lawatan","tl":"Maglibot","sv":"Ta turen"},"Tap a planet on the map if you want a closer look.":{"es":"Toca un planeta en el mapa si quieres verlo más de cerca.","pt":"Toque em um planeta no mapa se quiser ver mais de perto.","fr":"Appuyez sur une planète sur la carte si vous souhaitez la voir de plus près.","de":"Tippen Sie auf einen Planeten auf der Karte, wenn Sie ihn genauer betrachten möchten.","it":"Tocca un pianeta sulla mappa se vuoi dare un'occhiata più da vicino.","nl":"Tik op een planeet op de kaart als je deze van dichterbij wilt bekijken.","ru":"Коснитесь планеты на карте, если хотите рассмотреть ее поближе.","uk":"Торкніться планети на карті, якщо хочете розглянути її ближче.","pl":"Kliknij planetę na mapie, jeśli chcesz przyjrzeć się jej bliżej.","tr":"Daha yakından bakmak istiyorsanız haritadaki bir gezegene dokunun.","ar":"اضغط على كوكب على الخريطة إذا كنت تريد إلقاء نظرة فاحصة.","hi":"यदि आप नज़दीक से देखना चाहते हैं तो मानचित्र पर किसी ग्रह पर टैप करें।","bn":"আপনি যদি আরও ঘনিষ্ঠভাবে দেখতে চান তাহলে মানচিত্রে একটি গ্রহে আলতো চাপুন৷","ur":"اگر آپ قریب سے دیکھنا چاہتے ہیں تو نقشے پر کسی سیارے کو تھپتھپائیں۔","zh":"如果您想仔细观察，请点击地图上的行星。","zh-TW":"如果您想仔細觀察，請點擊地圖上的行星。","ja":"さらに詳しく調べたい場合は、地図上の惑星をタップします。","ko":"더 자세히 보고 싶다면 지도에서 행성을 탭하세요.","vi":"Nhấn vào một hành tinh trên bản đồ nếu bạn muốn xem kỹ hơn.","th":"แตะดาวเคราะห์บนแผนที่หากคุณต้องการมองให้ใกล้ยิ่งขึ้น","id":"Ketuk sebuah planet di peta jika Anda ingin melihat lebih dekat.","ms":"Ketik planet pada peta jika anda mahu melihat dengan lebih dekat.","tl":"I-tap ang isang planeta sa mapa kung gusto mo ng mas malapitang pagtingin.","sv":"Tryck på en planet på kartan om du vill ha en närmare titt."},"That is the Main Gate. Continue to Mission Control and the flight guide will pick up right there.":{"es":"Esa es la Puerta Principal. Continúe hasta Mission Control y la guía de vuelo lo recogerá allí mismo.","pt":"Esse é o Portão Principal. Continue até o Controle da Missão e o guia de vôo atenderá ali mesmo.","fr":"C'est la porte principale. Continuez vers Mission Control et le guide de vol viendra vous chercher sur place.","de":"Das ist das Haupttor. Fahren Sie weiter zur Mission Control und der Flugleiter wird Sie direkt dort abholen.","it":"Quella è la porta principale. Prosegui fino al Mission Control e la guida di volo riprenderà proprio lì.","nl":"Dat is de hoofdpoort. Ga verder naar Mission Control en de vluchtgids zal daar oppikken.","ru":"Это Главные ворота. Продолжайте движение к Центру управления полетами, и гид по полету подберет вас прямо там.","uk":"Це Головні ворота. Продовжуйте до управління польотом, і гід підніметься прямо звідти.","pl":"To jest Brama Główna. Przejdź do kontroli misji, a przewodnik lotniczy odbierze Cię właśnie tam.","tr":"Burası Ana Kapı. Görev Kontrolüne devam ettiğinizde uçuş rehberi tam orada karşılanacaktır.","ar":"تلك هي البوابة الرئيسية. استمر في مركز التحكم في المهمة وسوف يلتقط دليل الرحلة هناك.","hi":"वह मुख्य द्वार है. मिशन नियंत्रण जारी रखें और उड़ान गाइड वहीं से शुरू हो जाएगा।","bn":"সেটা হল মেইন গেট। মিশন কন্ট্রোলে চালিয়ে যান এবং ফ্লাইট গাইড ঠিক সেখানেই উঠবে।","ur":"وہ مین گیٹ ہے۔ مشن کنٹرول پر جاری رکھیں اور فلائٹ گائیڈ وہیں سے اٹھا لے گا۔","zh":"那是正门。继续前往任务控制中心，飞行指南将在那里接载。","zh-TW":"那是正門。繼續前往任務控制中心，飛行指南將在那裡接載。","ja":"それが正門です。ミッションコントロールに進むと、フライトガイドがすぐにお迎えに上がります。","ko":"그곳이 바로 메인 게이트입니다. 계속해서 Mission Control로 이동하면 비행 가이드가 바로 그곳에서 픽업됩니다.","vi":"Đó là Cổng Chính. Tiếp tục đến Mission Control và hướng dẫn chuyến bay sẽ đến ngay tại đó.","th":"นั่นคือประตูหลัก ดำเนินการต่อไปยัง Mission Control แล้วคู่มือการบินจะไปรับที่นั่น","id":"Itu adalah Gerbang Utama. Lanjutkan ke Mission Control dan panduan penerbangan akan langsung menjemput Anda di sana.","ms":"Itu adalah Pintu Utama. Teruskan ke Kawalan Misi dan pemandu penerbangan akan mengambilnya di sana.","tl":"Yan ang Main Gate. Magpatuloy sa Mission Control at ang flight guide ay kukunin doon.","sv":"Det är huvudporten. Fortsätt till Mission Control så hämtar flygguiden upp precis där."},"The center planet is the native hub, and seven spoke worlds orbit it. Tap any planet to inspect its vault status.":{"es":"El planeta central es el centro nativo y siete mundos radiales lo orbitan. Toca cualquier planeta para inspeccionar el estado de su bóveda.","pt":"O planeta central é o centro nativo e sete mundos falados orbitam-no. Toque em qualquer planeta para inspecionar o status do seu cofre.","fr":"La planète centrale est le centre natif et sept mondes en rayons tournent autour d'elle. Appuyez sur n'importe quelle planète pour inspecter son statut de coffre-fort.","de":"Der Zentralplanet ist der ursprüngliche Mittelpunkt und wird von sieben Speichenwelten umkreist. Tippen Sie auf einen Planeten, um seinen Tresorstatus zu überprüfen.","it":"Il pianeta centrale è il fulcro nativo e attorno ad esso orbitano sette mondi a raggi. Tocca qualsiasi pianeta per controllarne lo stato del caveau.","nl":"De middelste planeet is het oorspronkelijke centrum en er draaien zeven spaakwerelden omheen. Tik op een planeet om de kluisstatus te inspecteren.","ru":"Центральная планета является родным центром, и вокруг нее вращаются семь спицевых миров. Коснитесь любой планеты, чтобы проверить статус ее хранилища.","uk":"Центральна планета є рідним центром, а світи із семи спицями обертаються навколо неї. Торкніться будь-якої планети, щоб перевірити стан її сховища.","pl":"Centralna planeta jest rodzimym centrum, a krążą wokół niej siedem światów szprychowych. Dotknij dowolnej planety, aby sprawdzić stan jej skarbca.","tr":"Merkez gezegen yerel merkezdir ve yedi kollu dünya onun etrafında döner. Kasa durumunu incelemek için herhangi bir gezegene dokunun.","ar":"الكوكب المركزي هو المركز الأصلي، وتدور حوله عوالم سبعة تكلمية. اضغط على أي كوكب لتفقد حالة قبوته.","hi":"केंद्र ग्रह मूल केंद्र है, और सात तीलियाँ इसकी परिक्रमा करती हैं। किसी भी ग्रह की तिजोरी स्थिति का निरीक्षण करने के लिए उसे टैप करें।","bn":"কেন্দ্র গ্রহটি নেটিভ হাব, এবং সাতটি কথ্য বিশ্ব এটিকে প্রদক্ষিণ করে। যেকোনো গ্রহের ভল্টের স্থিতি পরীক্ষা করতে ট্যাপ করুন।","ur":"مرکزی سیارہ آبائی مرکز ہے، اور سات بولی والی دنیا اس کا چکر لگاتی ہے۔ کسی بھی سیارے کی والٹ کی حیثیت کا معائنہ کرنے کے لیے اسے تھپتھپائیں۔","zh":"中心行星是原生枢纽，七个轮辐世界围绕它运行。点击任何行星来检查其金库状态。","zh-TW":"中心行星是原生枢纽，七个轮辐世界围绕它运行。點擊任何行星來檢查其金庫狀態。","ja":"中心の惑星は本来のハブであり、7 つのスポークの世界がその周りを周回しています。惑星をタップして、その金庫のステータスを調べます。","ko":"중심 행성은 기본 허브이고, 7개의 스포크 세계가 그 주위를 공전합니다. 행성을 탭하여 금고 상태를 확인하세요.","vi":"Hành tinh trung tâm là trung tâm bản địa và có bảy thế giới nan hoa quay quanh nó. Nhấn vào bất kỳ hành tinh nào để kiểm tra trạng thái kho tiền của nó.","th":"ดาวเคราะห์ดวงกลางเป็นศูนย์กลางโดยกำเนิด และมีโลกที่มีก้านทั้ง 7 ดวงโคจรอยู่ แตะที่ดาวเคราะห์ดวงใดก็ได้เพื่อตรวจสอบสถานะห้องนิรภัย","id":"Planet pusat adalah hub aslinya, dan tujuh dunia berbicara mengorbitnya. Ketuk planet mana pun untuk memeriksa status brankasnya.","ms":"Planet tengah ialah hab asli, dan tujuh dunia bercakap mengorbitnya. Ketik mana-mana planet untuk memeriksa status bilik kebalnya.","tl":"Ang gitnang planeta ay ang katutubong hub, at pitong nagsalitang mundo ang umiikot dito. I-tap ang anumang planeta upang siyasatin ang status ng vault nito.","sv":"Mittplaneten är det inhemska navet, och sju ekrade världar kretsar runt den. Tryck på valfri planet för att inspektera dess valvstatus."},"The custody matrix and the live testnet ledger show where tokens sit on each chain, and they check that vault backing stays one-for-one.":{"es":"La matriz de custodia y el libro mayor de testnet en vivo muestran dónde se encuentran los tokens en cada cadena y verifican que el respaldo de la bóveda se mantenga uno por uno.","pt":"A matriz de custódia e o livro razão testnet ao vivo mostram onde os tokens estão em cada cadeia e verificam se o backup do cofre permanece um por um.","fr":"La matrice de garde et le grand livre testnet en direct montrent où se trouvent les jetons sur chaque chaîne et vérifient que le support du coffre-fort reste un pour un.","de":"Die Verwahrungsmatrix und das Live-Testnet-Ledger zeigen, wo sich die Token in jeder Kette befinden, und sie überprüfen, ob die Tresorunterstützung eins zu eins bleibt.","it":"La matrice di custodia e il registro live del testnet mostrano dove si trovano i token su ciascuna catena e controllano che il supporto del caveau rimanga uno a uno.","nl":"De bewaringsmatrix en het live testnet-grootboek laten zien waar tokens op elke keten zitten, en ze controleren of de kluisondersteuning één-op-één blijft.","ru":"Матрица хранения и действующий реестр тестовой сети показывают, где токены находятся в каждой цепочке, и проверяют, чтобы поддержка хранилища оставалась один к одному.","uk":"Матриця зберігання та реєстр тестової мережі в реальному часі показують, де знаходяться токени в кожному ланцюжку, і вони перевіряють, чи підтримка сховища залишається один до одного.","pl":"Matryca przechowywania i księga sieci testowej na żywo pokazują, gdzie tokeny znajdują się w każdym łańcuchu, i sprawdzają, czy zabezpieczenie skarbca pozostaje 1 do 1.","tr":"Saklama matrisi ve canlı test ağı defteri, tokenların her zincirde nerede bulunduğunu gösterir ve kasa desteğinin bire bir kaldığını kontrol ederler.","ar":"تُظهر مصفوفة الحضانة ودفتر الأستاذ المباشر لشبكة الاختبار مكان وجود الرموز المميزة على كل سلسلة، ويتحققون من بقاء دعم القبو واحدًا مقابل واحد.","hi":"कस्टडी मैट्रिक्स और लाइव टेस्टनेट लेजर दिखाते हैं कि प्रत्येक श्रृंखला पर टोकन कहां बैठते हैं, और वे जांचते हैं कि वॉल्ट बैकिंग एक-के-लिए-एक रहती है।","bn":"কাস্টডি ম্যাট্রিক্স এবং লাইভ টেস্টনেট লেজার দেখায় যেখানে প্রতিটি চেইনে টোকেন বসে থাকে এবং তারা পরীক্ষা করে যে ভল্ট ব্যাকিং একের পর এক থাকে।","ur":"کسٹڈی میٹرکس اور لائیو ٹیسٹ نیٹ لیجر دکھاتے ہیں کہ ہر چین پر ٹوکن کہاں بیٹھتے ہیں، اور وہ چیک کرتے ہیں کہ والٹ کی پشت پناہی ایک ایک کے لیے رہتی ہے۔","zh":"托管矩阵和实时测试网分类账显示了代币在每条链上的位置，并检查金库支持是否保持一对一。","zh-TW":"託管矩陣和即時測試網分類帳顯示了代幣在每條鏈上的位置，並檢查金庫支援是否保持一對一。","ja":"カストディ マトリックスとライブ テストネット台帳は、各チェーン上のトークンの位置を示し、ボールトのバッキングが 1 対 1 で維持されていることを確認します。","ko":"보관 매트릭스와 라이브 테스트넷 원장은 토큰이 각 체인의 어디에 있는지 보여주고 볼트 지원이 일대일로 유지되는지 확인합니다.","vi":"Ma trận lưu ký và sổ cái mạng thử nghiệm trực tiếp hiển thị vị trí của các mã thông báo trên mỗi chuỗi và họ kiểm tra xem việc hỗ trợ kho tiền có duy trì từng cái một hay không.","th":"เมทริกซ์การดูแลและบัญชีแยกประเภทเทสเน็ตสดแสดงให้เห็นว่าโทเค็นอยู่ที่ใดบนแต่ละเชน และจะตรวจสอบว่าการสำรองข้อมูลของห้องนิรภัยยังคงเป็นแบบหนึ่งต่อหนึ่ง","id":"Matriks penyimpanan dan buku besar testnet langsung menunjukkan posisi token di setiap rantai, dan memeriksa apakah dukungan vault tetap satu-untuk-satu.","ms":"Matriks jagaan dan lejar testnet langsung menunjukkan tempat token berada pada setiap rantai, dan mereka menyemak bahawa sokongan bilik kebal kekal satu-untuk-satu.","tl":"Ang custody matrix at ang live na testnet ledger ay nagpapakita kung saan makikita ang mga token sa bawat chain, at tinitingnan nila na ang vault backing ay nananatiling one-for-one.","sv":"Vårdnadsmatrisen och livetestnet-reskontran visar var tokens sitter på varje kedja, och de kontrollerar att valvstödet förblir en-mot-en."},"The eight planet cards are XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera, and Midnight. Click any two planets to set your origin and destination.":{"es":"Las ocho cartas de planetas son XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera y Midnight. Haga clic en dos planetas cualesquiera para establecer su origen y destino.","pt":"As oito cartas de planeta são XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera e Midnight. Clique em quaisquer dois planetas para definir sua origem e destino.","fr":"Les huit cartes planète sont XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera et Midnight. Cliquez sur deux planètes pour définir votre origine et votre destination.","de":"Die acht Planetenkarten sind XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera und Midnight. Klicken Sie auf zwei beliebige Planeten, um Ihren Ursprung und Ihr Ziel festzulegen.","it":"Le otto carte pianeta sono XRPL, Solana, Xahau, Stellar, Base, BNB Catena intelligente, Hedera e Midnight. Fai clic su due pianeti qualsiasi per impostare l'origine e la destinazione.","nl":"De acht planeetkaarten zijn XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera en Midnight. Klik op twee willekeurige planeten om uw herkomst en bestemming in te stellen.","ru":"Восемь карт планет: XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera и Midnight. Нажмите на любые две планеты, чтобы указать отправную точку и пункт назначения.","uk":"Вісім карт планет: XRPL, Solana, Xahau, Stellar, Base, BNB Розумний ланцюжок, Hedera та Midnight. Клацніть будь-які дві планети, щоб установити вихідну та кінцеву точки.","pl":"Osiem kart planet to XRPL, Solana, Xahau, Stellar, Base, BNB Inteligentny Łańcuch, Hedera i Midnight. Kliknij dowolne dwie planety, aby ustawić punkt początkowy i docelowy.","tr":"Sekiz gezegen kartı XRPL, Solana, Xahau, Stellar, Base, BNB Akıllı Zincir, Hedera ve Midnight'dir. Başlangıç ​​noktanızı ve varış noktanızı ayarlamak için herhangi iki gezegene tıklayın.","ar":"بطاقات الكوكب الثمانية هي XRPL، Solana، Xahau، Stellar، Base، BNB السلسلة الذكية، Hedera، وMidnight. انقر فوق أي كوكبين لتعيين الأصل والوجهة.","hi":"आठ ग्रह कार्ड हैं XRPL, Solana, Xahau, Stellar, Base, BNB स्मार्ट चेन, Hedera, और Midnight। अपना उद्गम और गंतव्य निर्धारित करने के लिए किन्हीं दो ग्रहों पर क्लिक करें।","bn":"আটটি প্ল্যানেট কার্ড হল XRPL, Solana, Xahau, Stellar, Base, BNB স্মার্ট চেইন, Hedera এবং Midnight। আপনার উত্স এবং গন্তব্য সেট করতে যেকোনো দুটি গ্রহে ক্লিক করুন।","ur":"آٹھ سیارے کارڈز ہیں XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera, اور Midnight. اپنی اصل اور منزل طے کرنے کے لیے کسی بھی دو سیاروں پر کلک کریں۔","zh":"八张星球卡分别是XRPL、Solana、Xahau、Stellar、Base、BNB智能链、Hedera、Midnight。单击任意两个行星来设置您的出发地和目的地。","zh-TW":"八張星球牌分別是XRPL、Solana、Xahau、Stellar、Base、BNB智能鏈、Hedera、Midnight。點擊任何兩個行星來設定您的出發地和目的地。","ja":"8 つの惑星カードは、XRPL、Solana、Xahau、Stellar、Base、BNB スマートチェーン、Hedera、Midnight です。任意の 2 つの惑星をクリックして、出発地と目的地を設定します。","ko":"8개의 행성 카드는 XRPL, Solana, Xahau, Stellar, Base, BNB 스마트 체인, Hedera, Midnight입니다. 두 개의 행성을 클릭하여 출발지와 목적지를 설정하세요.","vi":"Tám thẻ hành tinh là XRPL, Solana, Xahau, Stellar, Base, BNB Chuỗi thông minh, Hedera và Midnight. Nhấp vào hai hành tinh bất kỳ để đặt điểm xuất phát và điểm đến của bạn.","th":"การ์ดดาวเคราะห์ทั้งแปดใบ ได้แก่ XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera และ Midnight คลิกดาวเคราะห์สองดวงใดก็ได้เพื่อกำหนดต้นทางและปลายทางของคุณ","id":"Delapan kartu planet adalah XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera, dan Midnight. Klik dua planet mana saja untuk menentukan asal dan tujuan Anda.","ms":"Lapan kad planet ialah XRPL, Solana, Xahau, Stellar, Base, BNB Rantai Pintar, Hedera dan Midnight. Klik mana-mana dua planet untuk menetapkan asal dan destinasi anda.","tl":"Ang walong planeta card ay XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera, at Midnight. Mag-click sa alinmang dalawang planeta upang itakda ang iyong pinagmulan at patutunguhan.","sv":"De åtta planetkorten är XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera och Midnight. Klicka på två planeter för att ange ditt ursprung och destination."},"This is the Bridge console.":{"es":"Esta es la consola Bridge.","pt":"Este é o console do Bridge.","fr":"Il s'agit de la console Bridge.","de":"Dies ist die Bridge-Konsole.","it":"Questa è la console Bridge.","nl":"Dit is de Bridge-console.","ru":"Это консоль Bridge.","uk":"Це консоль Bridge.","pl":"To jest konsola Bridge.","tr":"Bu Köprü konsolu.","ar":"هذه هي وحدة التحكم Bridge.","hi":"यह ब्रिज कंसोल है.","bn":"এটি ব্রিজ কনসোল।","ur":"یہ برج کنسول ہے۔","zh":"这是 Bridge 控制台。","zh-TW":"這是 Bridge 控制台。","ja":"これがブリッジコンソールです。","ko":"브릿지 콘솔입니다.","vi":"Đây là bảng điều khiển Bridge.","th":"นี่คือคอนโซลบริดจ์","id":"Ini adalah konsol Bridge.","ms":"Ini ialah konsol Bridge.","tl":"Ito ang Bridge console.","sv":"Det här är Bridge-konsolen."},"This page is the Community Angel DAO proposal: an open community raise capped at $1,000,000. The legal structure comes first, before any raise opens.":{"es":"Esta página es la propuesta de Community Angel DAO: un aumento comunitario abierto con un límite de $1,000,000. La estructura legal es lo primero, antes de que se abra cualquier aumento.","pt":"Esta página é a proposta do Community Angel DAO: uma arrecadação comunitária aberta limitada a US$ 1.000.000. A estrutura legal vem em primeiro lugar, antes de qualquer aumento ser aberto.","fr":"Cette page est la proposition Community Angel DAO : une augmentation communautaire ouverte plafonnée à 1 000 000 $. La structure juridique vient en premier, avant l’ouverture de toute relance.","de":"Diese Seite ist der Community Angel DAO-Vorschlag: eine offene Community-Spende, die auf 1.000.000 US-Dollar begrenzt ist. Die rechtliche Struktur steht an erster Stelle, bevor eine Gehaltserhöhung eröffnet wird.","it":"Questa pagina è la proposta di Community Angel DAO: una raccolta comunitaria aperta limitata a $ 1.000.000. La struttura legale viene prima dell'apertura di qualsiasi rilancio.","nl":"Deze pagina is het Community Angel DAO-voorstel: een open community-verhoging met een maximum van $ 1.000.000. De juridische structuur komt op de eerste plaats, voordat er een verhoging plaatsvindt.","ru":"На этой странице представлено предложение Community Angel DAO: открытый сбор средств сообщества ограничен суммой в 1 000 000 долларов США. Юридическая структура стоит на первом месте, прежде чем начнется какое-либо повышение.","uk":"Ця сторінка є пропозицією Community Angel DAO: відкрите підвищення спільноти обмежене 1 000 000 доларів США. Юридична структура стоїть на першому місці, перш ніж відкривається будь-яке підвищення.","pl":"Na tej stronie znajduje się propozycja Angel DAO: otwarta zbiórka społeczności ograniczona do 1 000 000 dolarów. Struktura prawna jest najważniejsza, zanim nastąpi jakiekolwiek podbicie.","tr":"Bu sayfa Angel DAO teklifidir: 1.000.000 ABD Doları ile sınırlı açık bir topluluk zammı. Herhangi bir zam yapılmadan önce yasal yapı gelir.","ar":"هذه الصفحة هي اقتراح Community Angel DAO: زيادة مجتمعية مفتوحة بحد أقصى 1,000,000 دولار. يأتي الهيكل القانوني أولاً، قبل فتح أي زيادة.","hi":"यह पेज कम्युनिटी Angel DAO प्रस्ताव है: एक खुली सामुदायिक वृद्धि $1,000,000 तक सीमित है। कोई भी वेतन वृद्धि शुरू होने से पहले कानूनी संरचना सबसे पहले आती है।","bn":"এই পৃষ্ঠাটি হল Angel DAO প্রস্তাব: একটি উন্মুক্ত সম্প্রদায়ের বৃদ্ধি $1,000,000 এ সীমাবদ্ধ। আইনি কাঠামো প্রথমে আসে, কোনো উত্থাপন খোলার আগে।","ur":"یہ صفحہ Angel DAO کی تجویز ہے: ایک کھلی کمیونٹی میں اضافہ $1,000,000 تک محدود ہے۔ کوئی بھی اضافہ کھلنے سے پہلے قانونی ڈھانچہ سب سے پہلے آتا ہے۔","zh":"此页面是 Community Angel DAO 提案：公开社区筹集上限为 1,000,000 美元。在任何加薪开始之前，法律结构是第一位的。","zh-TW":"此頁面是 Community Angel DAO 提案：公開社區籌集上限為 1,000,000 美元。在任何加薪開始之前，法律結構是第一位的。","ja":"このページはコミュニティ Angel DAO の提案です。オープン コミュニティでの募金の上限は 1,000,000 ドルです。昇給が開始される前に、法的構造が最初に決まります。","ko":"이 페이지는 커뮤니티 Angel DAO 제안입니다: 공개 커뮤니티 모금 상한선은 $1,000,000입니다. 인상이 시작되기 전에 법적 구조가 우선입니다.","vi":"Trang này là đề xuất của Community Angel DAO: mức tăng vốn cộng đồng mở được giới hạn ở mức 1.000.000 USD. Cấu trúc pháp lý được đặt lên hàng đầu trước khi bắt đầu bất kỳ đợt tăng lương nào.","th":"หน้านี้คือข้อเสนอ Community Angel DAO: ชุมชนแบบเปิดเพิ่มได้สูงสุด 1,000,000 ดอลลาร์ โครงสร้างทางกฎหมายต้องมาก่อน ก่อนที่จะมีการขึ้นเงินเดือนใดๆ","id":"Halaman ini adalah proposal Community Angel DAO: peningkatan komunitas terbuka dibatasi hingga $1.000.000. Struktur hukum menjadi prioritas utama, sebelum kenaikan gaji dibuka.","ms":"Halaman ini ialah cadangan Angel DAO: kenaikan gaji komuniti terbuka dihadkan pada $1,000,000. Struktur undang-undang diutamakan, sebelum sebarang kenaikan gaji dibuka.","tl":"Ang page na ito ay ang panukala ng Community Angel DAO: isang open community raise na nilimitahan sa $1,000,000. Mauuna ang legal na istruktura, bago magbukas ang anumang pagtaas.","sv":"Den här sidan är Community Angel DAO-förslaget: en öppen community-höjning med ett tak på $1 000 000. Den juridiska strukturen kommer först, innan någon höjning öppnas."},"Transfer anything on one rail":{"es":"Transfiere cualquier cosa en un solo carril","pt":"Transfira qualquer coisa em um trilho","fr":"Transférez n'importe quoi sur un seul rail","de":"Übertragen Sie alles auf einer Schiene","it":"Trasferisci qualsiasi cosa su un binario","nl":"Breng alles over op één rail","ru":"Передавайте что угодно по одному рельсу","uk":"Перенесіть будь-що на одній рейці","pl":"Przenieś wszystko na jedną szynę","tr":"Her şeyi tek ray üzerinde aktarın","ar":"نقل أي شيء على سكة واحدة","hi":"एक रेल पर कुछ भी स्थानांतरित करें","bn":"এক রেলে কিছু স্থানান্তর করুন","ur":"ایک ریل پر کچھ بھی منتقل کریں۔","zh":"在一根轨道上转移任何东西","zh-TW":"在一根軌道上轉移任何東西","ja":"あらゆるものを 1 つのレールで転送","ko":"하나의 레일로 무엇이든 전송하세요","vi":"Chuyển mọi thứ trên một đường ray","th":"ถ่ายโอนทุกสิ่งบนรางเดียว","id":"Pindahkan apa pun ke satu rel","ms":"Pindahkan apa-apa pada satu rel","tl":"Maglipat ng kahit ano sa isang riles","sv":"Överför vad som helst på en skena"},"Transfer is up — same chain, your asset.":{"es":"La transferencia ha finalizado: la misma cadena, su activo.","pt":"A transferência está ativa – mesma cadeia, seu ativo.","fr":"Le transfert est en cours : la même chaîne, votre atout.","de":"Die Übertragung ist aktiv – dieselbe Kette, Ihr Vermögenswert.","it":"Il trasferimento è attivo: stessa catena, la tua risorsa.","nl":"De overdracht is voltooid: dezelfde keten, uw bezit.","ru":"Трансфер выполнен — та же цепочка, ваш актив.","uk":"Передача завершена — той же ланцюжок, ваш актив.","pl":"Transfer dobiegł końca – ta sama sieć, Twój zasób.","tr":"Transfer başladı; aynı zincir, sizin varlığınız.","ar":"لقد تم النقل - نفس السلسلة، الأصول الخاصة بك.","hi":"स्थानांतरण चालू है - वही श्रृंखला, आपकी संपत्ति।","bn":"স্থানান্তর করা হয়েছে — একই চেইন, আপনার সম্পদ।","ur":"منتقلی جاری ہے — وہی سلسلہ، آپ کا اثاثہ۔","zh":"转移已完成——同一条链，您的资产。","zh-TW":"轉移已完成—同一條鏈，您的資產。","ja":"転送が完了しました — 同じチェーン、あなたの資産。","ko":"전송이 완료되었습니다. 동일한 체인, 귀하의 자산입니다.","vi":"Chuyển khoản đã hoàn tất - cùng một chuỗi, tài sản của bạn.","th":"การโอนสิ้นสุดลงแล้ว — ห่วงโซ่เดียวกัน ทรัพย์สินของคุณ","id":"Transfer sudah habis — rantai yang sama, aset Anda.","ms":"Pemindahan selesai — rantaian yang sama, aset anda.","tl":"Tapos na ang paglipat — parehong chain, ang iyong asset.","sv":"Överföringen är uppe - samma kedja, din tillgång."},"Transfer sends native coins, listed tokens, or a custom token directly on the chain you choose. When this step ends, the console goes back to Bridge.":{"es":"Transfer envía monedas nativas, tokens listados o un token personalizado directamente en la cadena que elijas. Cuando finaliza este paso, la consola vuelve a Bridge.","pt":"A transferência envia moedas nativas, tokens listados ou um token personalizado diretamente na cadeia que você escolher. Quando esta etapa terminar, o console volta para o Bridge.","fr":"Le transfert envoie des pièces natives, des jetons répertoriés ou un jeton personnalisé directement sur la chaîne de votre choix. Une fois cette étape terminée, la console revient à Bridge.","de":"Transfer sendet native Münzen, gelistete Token oder einen benutzerdefinierten Token direkt an die von Ihnen gewählte Kette. Wenn dieser Schritt beendet ist, kehrt die Konsole zu Bridge zurück.","it":"Il trasferimento invia monete native, token elencati o un token personalizzato direttamente sulla catena che scegli. Al termine di questo passaggio, la console torna a Bridge.","nl":"Transfer verzendt native munten, beursgenoteerde tokens of een aangepast token rechtstreeks naar de keten die u kiest. Wanneer deze stap eindigt, gaat de console terug naar Bridge.","ru":"Transfer отправляет собственные монеты, перечисленные токены или пользовательский токен непосредственно в выбранную вами цепочку. Когда этот шаг закончится, консоль вернется в Bridge.","uk":"Transfer надсилає нативні монети, перелічені токени або спеціальний токен безпосередньо у вибраний вами ланцюжок. Після завершення цього кроку консоль повертається до Bridge.","pl":"Transfer wysyła monety natywne, tokeny wystawione lub tokeny niestandardowe bezpośrednio do wybranego łańcucha. Kiedy ten krok się zakończy, konsola powróci do Bridge.","tr":"Transfer, yerel paraları, listelenen tokenları veya özel bir tokeni doğrudan seçtiğiniz zincire gönderir. Bu adım bittiğinde konsol Bridge'e geri döner.","ar":"يرسل التحويل عملات معدنية أصلية أو رموزًا مميزة مدرجة أو رمزًا مخصصًا مباشرةً على السلسلة التي تختارها. عند انتهاء هذه الخطوة، تعود وحدة التحكم إلى Bridge.","hi":"स्थानांतरण सीधे आपके द्वारा चुनी गई श्रृंखला पर देशी सिक्के, सूचीबद्ध टोकन या एक कस्टम टोकन भेजता है। जब यह चरण समाप्त हो जाता है, तो कंसोल ब्रिज पर वापस चला जाता है।","bn":"স্থানান্তর আপনার চয়ন করা চেইনে সরাসরি নেটিভ কয়েন, তালিকাভুক্ত টোকেন বা একটি কাস্টম টোকেন পাঠায়। এই ধাপটি শেষ হলে, কনসোলটি সেতুতে ফিরে যায়।","ur":"منتقلی مقامی سکے، درج ٹوکن، یا اپنی مرضی کے مطابق ٹوکن براہ راست آپ کی منتخب کردہ چین پر بھیجتی ہے۔ جب یہ مرحلہ ختم ہوتا ہے، کنسول واپس پل پر چلا جاتا ہے۔","zh":"转账将原生代币、列出的代币或自定义代币直接发送到您选择的链上。此步骤结束后，控制台将返回到 Bridge。","zh-TW":"轉帳將原生代幣、列出的代幣或自訂代幣直接發送到您選擇的鏈上。此步驟結束後，控制台將返回到 Bridge。","ja":"Transfer は、ネイティブ コイン、リストされたトークン、またはカスタム トークンを選択したチェーンに直接送信します。このステップが終了すると、コンソールは Bridge に戻ります。","ko":"전송은 선택한 체인에 직접 기본 코인, 상장 토큰 또는 사용자 정의 토큰을 보냅니다. 이 단계가 끝나면 콘솔은 Bridge로 돌아갑니다.","vi":"Chuyển khoản gửi tiền gốc, mã thông báo được liệt kê hoặc mã thông báo tùy chỉnh trực tiếp trên chuỗi bạn chọn. Khi bước này kết thúc, bảng điều khiển sẽ quay trở lại Bridge.","th":"การโอนเงินจะส่งเหรียญพื้นเมือง โทเค็นที่ระบุไว้ หรือโทเค็นที่กำหนดเองโดยตรงบนเครือข่ายที่คุณเลือก เมื่อขั้นตอนนี้สิ้นสุดลง คอนโซลจะกลับไปที่ Bridge","id":"Transfer mengirimkan koin asli, token terdaftar, atau token khusus langsung ke rantai yang Anda pilih. Ketika langkah ini berakhir, konsol kembali ke Bridge.","ms":"Pemindahan menghantar syiling asli, token tersenarai atau token tersuai terus pada rantaian yang anda pilih. Apabila langkah ini tamat, konsol kembali ke Bridge.","tl":"Ang paglipat ay nagpapadala ng mga native na barya, nakalistang mga token, o isang custom na token nang direkta sa chain na iyong pipiliin. Kapag natapos ang hakbang na ito, babalik ang console sa Bridge.","sv":"Transfer skickar inhemska mynt, listade tokens eller en anpassad token direkt på kedjan du väljer. När detta steg är slut, går konsolen tillbaka till Bridge."},"Try clicking two planets to plot a route.":{"es":"Intente hacer clic en dos planetas para trazar una ruta.","pt":"Experimente clicar em dois planetas para traçar uma rota.","fr":"Essayez de cliquer sur deux planètes pour tracer un itinéraire.","de":"Klicken Sie auf zwei Planeten, um eine Route zu planen.","it":"Prova a fare clic su due pianeti per tracciare un percorso.","nl":"Probeer op twee planeten te klikken om een ​​route uit te stippelen.","ru":"Попробуйте щелкнуть две планеты, чтобы проложить маршрут.","uk":"Спробуйте клацнути дві планети, щоб прокласти маршрут.","pl":"Spróbuj kliknąć dwie planety, aby wytyczyć trasę.","tr":"Bir rota çizmek için iki gezegene tıklamayı deneyin.","ar":"حاول النقر فوق كوكبين لرسم طريق.","hi":"मार्ग निर्धारित करने के लिए दो ग्रहों पर क्लिक करने का प्रयास करें।","bn":"একটি রুট প্লট করতে দুটি গ্রহে ক্লিক করার চেষ্টা করুন।","ur":"ایک راستہ بنانے کے لیے دو سیاروں پر کلک کرنے کی کوشش کریں۔","zh":"尝试单击两个行星来绘制路线。","zh-TW":"嘗試點擊兩個行星來繪製路線。","ja":"2 つの惑星をクリックしてルートをプロットしてみてください。","ko":"두 개의 행성을 클릭하여 경로를 그려보세요.","vi":"Hãy thử nhấp vào hai hành tinh để vẽ đường đi.","th":"ลองคลิกดาวเคราะห์สองดวงเพื่อวางแผนเส้นทาง","id":"Coba klik dua planet untuk merencanakan rute.","ms":"Cuba klik dua planet untuk merancang laluan.","tl":"Subukang mag-click sa dalawang planeta upang magplano ng ruta.","sv":"Försök att klicka på två planeter för att rita en rutt."},"Use the token selector or address lookup when it is on the page.":{"es":"Utilice el selector de token o la búsqueda de direcciones cuando esté en la página.","pt":"Use o seletor de token ou a pesquisa de endereço quando estiver na página.","fr":"Utilisez le sélecteur de jetons ou la recherche d'adresse lorsqu'il se trouve sur la page.","de":"Verwenden Sie die Token-Auswahl oder die Adresssuche, wenn diese auf der Seite vorhanden ist.","it":"Utilizza il selettore di token o la ricerca dell'indirizzo quando è sulla pagina.","nl":"Gebruik de tokenkiezer of het opzoeken van adressen wanneer deze op de pagina staat.","ru":"Используйте селектор токенов или поиск адреса, когда он находится на странице.","uk":"Використовуйте селектор маркерів або пошук адреси, коли він є на сторінці.","pl":"Użyj selektora tokena lub wyszukiwania adresu, gdy znajduje się on na stronie.","tr":"Sayfadayken belirteç seçiciyi veya adres aramayı kullanın.","ar":"استخدم محدد الرمز المميز أو البحث عن العنوان عندما يكون على الصفحة.","hi":"जब यह पृष्ठ पर हो तो टोकन चयनकर्ता या पता लुकअप का उपयोग करें।","bn":"পৃষ্ঠায় থাকাকালীন টোকেন নির্বাচক বা ঠিকানা অনুসন্ধান ব্যবহার করুন।","ur":"ٹوکن سلیکٹر یا ایڈریس تلاش کرنے کا استعمال کریں جب یہ صفحہ پر ہو۔","zh":"当令牌选择器或地址查找位于页面上时，请使用它。","zh-TW":"當令牌選擇器或位址尋找位於頁面上時，請使用它。","ja":"ページ上にある場合は、トークン セレクターまたはアドレス検索を使用します。","ko":"페이지에 있는 경우 토큰 선택기 또는 주소 조회를 사용하세요.","vi":"Sử dụng bộ chọn mã thông báo hoặc tra cứu địa chỉ khi nó ở trên trang.","th":"ใช้ตัวเลือกโทเค็นหรือการค้นหาที่อยู่เมื่ออยู่บนเพจ","id":"Gunakan pemilih token atau pencarian alamat saat berada di halaman.","ms":"Gunakan pemilih token atau carian alamat apabila ia berada di halaman.","tl":"Gamitin ang tagapili ng token o paghahanap ng address kapag ito ay nasa pahina.","sv":"Använd tokenväljaren eller adresssökningen när den är på sidan."},"Watch Buy open — Sell follows the same blank-first idea.":{"es":"Mire Comprar abierto: Vender sigue la misma idea de dejar primero el espacio en blanco.","pt":"Observe a compra aberta - a venda segue a mesma ideia do branco primeiro.","fr":"Regardez l'achat ouvert - La vente suit la même idée du premier blanc.","de":"Watch Buy open – Sell folgt der gleichen Blank-First-Idee.","it":"Guarda Acquista aperto: la vendita segue la stessa idea del primo vuoto.","nl":"Kijk Koop open - Verkopen volgt hetzelfde blanco-eerst-idee.","ru":"Следите за открытием покупки — продажа следует той же идее «сначала с пустого места».","uk":"Спостерігати за відкриттям «Купити» — «Продавати» слідує тій самій ідеї «спершу пусте».","pl":"Obserwuj opcję Kup otwarty — Sprzedaj zgodnie z tą samą ideą: najpierw puste miejsce.","tr":"Açık Satın Al'ı izleyin - Satış, aynı boş ilk fikri takip eder.","ar":"شاهد الشراء مفتوحًا - يتبع البيع نفس فكرة \"الفارغ أولاً\".","hi":"खरीदें खुला देखें - बेचें उसी ब्लैंक-फर्स्ट विचार का अनुसरण करता है।","bn":"বাই খোলা দেখুন — বিক্রি একই ফাঁকা-প্রথম ধারণা অনুসরণ করে।","ur":"خریدیں کھولیں دیکھیں — سیل اسی خالی-پہلے خیال کی پیروی کرتا ہے۔","zh":"观察买入开盘——卖出遵循同样的空白优先理念。","zh-TW":"觀察買入開盤－賣出遵循同樣的空白優先理念。","ja":"買いがオープンになっているのを見て、売りは同じ白紙ファーストの考え方に従います。","ko":"Watch Buy open — Sell은 동일한 공백 우선 아이디어를 따릅니다.","vi":"Xem Mua mở - Bán theo cùng một ý tưởng ban đầu.","th":"Watch Buy open — ขายเป็นไปตามแนวคิดที่ว่างเปล่าก่อนเหมือนกัน","id":"Tonton Beli terbuka — Jual mengikuti ide kosong-pertama yang sama.","ms":"Tonton Beli terbuka — Jual mengikut idea kosong pertama yang sama.","tl":"Panoorin ang Bukas na Bumili — Ibenta ay sumusunod sa parehong blangko-unang ideya.","sv":"Titta på Köp öppet — Sälj följer samma idé."},"Where the tokens live":{"es":"Donde viven las fichas","pt":"Onde vivem os tokens","fr":"Où vivent les jetons","de":"Wo die Token leben","it":"Dove vivono i gettoni","nl":"Waar de tokens wonen","ru":"Где живут токены","uk":"Де живуть жетони","pl":"Gdzie żyją tokeny","tr":"Jetonların yaşadığı yer","ar":"حيث تعيش الرموز","hi":"जहां टोकन रहते हैं","bn":"যেখানে টোকেন থাকে","ur":"جہاں ٹوکن رہتے ہیں۔","zh":"代币所在的地方","zh-TW":"代幣所在的地方","ja":"トークンが存在する場所","ko":"토큰이 사는 곳","vi":"Token tồn tại ở đâu","th":"โทเค็นอาศัยอยู่ที่ไหน","id":"Tempat token berada","ms":"Tempat tinggal token","tl":"Kung saan nakatira ang mga token","sv":"Där polletterna bor"},"You have seen the map and the vault picture. Continue to the Community Angel DAO and the guide will resume there.":{"es":"Has visto el mapa y la imagen de la bóveda. Continúe hasta Community Angel DAO y la guía se reanudará allí.","pt":"Você viu o mapa e a imagem do cofre. Continue para o Community Angel DAO e o guia será retomado lá.","fr":"Vous avez vu la carte et l'image du coffre-fort. Continuez vers le Community Angel DAO et le guide y reprendra.","de":"Sie haben die Karte und das Tresorbild gesehen. Fahren Sie mit dem Community Angel DAO fort und der Leitfaden wird dort fortgesetzt.","it":"Hai visto la mappa e l'immagine del caveau. Prosegui nella Community Angel DAO e la guida riprenderà lì.","nl":"Je hebt de kaart en de kluisfoto gezien. Ga verder naar de Community Angel DAO en de gids zal daar verder gaan.","ru":"Вы видели карту и изображение хранилища. Продолжайте движение к Community Angel DAO, и руководство продолжится там.","uk":"Ви бачили карту та зображення сховища. Перейдіть до Community Angel DAO, і посібник продовжиться там.","pl":"Widziałeś mapę i obraz skarbca. Przejdź do Angel DAO, a przewodnik zostanie tam wznowiony.","tr":"Haritayı ve kasa resmini gördünüz. Community Angel DAO'ya devam ettiğinizde rehber orada devam edecektir.","ar":"لقد رأيت الخريطة وصورة القبو. تابع إلى Community Angel DAO وسيستأنف الدليل هناك.","hi":"आपने नक्शा और तिजोरी का चित्र देखा है। कम्युनिटी Angel DAO को जारी रखें और गाइड वहां फिर से शुरू होगा।","bn":"আপনি মানচিত্র এবং ভল্ট ছবি দেখেছেন. Angel DAO-তে চালিয়ে যান এবং গাইড সেখানে আবার শুরু হবে।","ur":"آپ نے نقشہ اور والٹ کی تصویر دیکھی ہے۔ Angel DAO کو جاری رکھیں اور گائیڈ وہاں دوبارہ شروع ہو جائے گا۔","zh":"您已经看到了地图和金库图片。继续前往社区Angel DAO，指南将在那里继续。","zh-TW":"您已經看到了地圖和金庫圖片。繼續前往社區Angel DAO，指南將在那裡繼續。","ja":"地図と金庫の写真を見ました。 Community Angel DAO に進むと、そこでガイドが再開されます。","ko":"당신은 지도와 금고 사진을 보았습니다. 계속해서 Community Angel DAO로 이동하면 가이드가 그곳에서 다시 시작됩니다.","vi":"Bạn đã nhìn thấy bản đồ và hình ảnh hầm. Tiếp tục đến Cộng đồng Angel DAO và hướng dẫn sẽ tiếp tục ở đó.","th":"คุณได้เห็นแผนที่และภาพห้องนิรภัยแล้ว ไปต่อที่ Community Angel DAO และคำแนะนำจะดำเนินการต่อที่นั่น","id":"Anda telah melihat peta dan gambar brankas. Lanjutkan ke Community Angel DAO dan panduan akan dilanjutkan di sana.","ms":"Anda telah melihat peta dan gambar peti besi. Teruskan ke Community Angel DAO dan panduan akan disambung semula di sana.","tl":"Nakita mo na ang mapa at ang vault na larawan. Magpatuloy sa Community Angel DAO at ang gabay ay magpapatuloy doon.","sv":"Du har sett kartan och valvbilden. Fortsätt till Community Angel DAO och guiden kommer att återupptas där."},"You made it through the Main Gate, Mission Control, and the Angel DAO. Head back to Quantum Gate, or replay the tour anytime.":{"es":"Pasaste la puerta principal, el control de la misión y el Angel DAO. Regresa a Quantum Gate o repite el recorrido en cualquier momento.","pt":"Você passou pelo portão principal, pelo controle da missão e pelo Angel DAO. Volte para Quantum Gate ou reproduza o tour a qualquer momento.","fr":"Vous avez franchi la porte principale, Mission Control et Angel DAO. Revenez à Quantum Gate ou rejouez la visite à tout moment.","de":"Sie haben es durch das Haupttor, die Missionskontrolle und das Angel DAO geschafft. Gehen Sie zurück zu Quantum Gate oder spielen Sie die Tour jederzeit noch einmal ab.","it":"Hai superato il cancello principale, il controllo missione e l'Angel DAO. Torna a Quantum Gate o riproduci il tour in qualsiasi momento.","nl":"Je bent door de hoofdpoort, Mission Control en de Angel DAO gekomen. Ga terug naar Quantum Gate of speel de tour op elk gewenst moment opnieuw.","ru":"Вы прошли через Главные ворота, Центр управления полетами и Angel DAO. Возвращайтесь в Quantum Gate или воспроизведите тур в любое время.","uk":"Ви пройшли через головні ворота, управління місією та Angel DAO. Поверніться до Quantum Gate або перегляньте екскурсію будь-коли.","pl":"Udało ci się przejść przez główną bramę, kontrolę misji i Angel DAO. Wróć do Quantum Gate lub odtwórz wycieczkę w dowolnym momencie.","tr":"Ana Kapıyı, Görev Kontrolünü ve Angel DAO'yu geçmeyi başardınız. Quantum Gate'e geri dönün veya turu istediğiniz zaman tekrar oynatın.","ar":"لقد نجحت في عبور البوابة الرئيسية، ومركز التحكم في المهمة، والAngel DAO DAO. عد إلى Quantum Gate، أو أعد تشغيل الجولة في أي وقت.","hi":"आपने इसे मुख्य द्वार, मिशन नियंत्रण और Angel DAO के माध्यम से बनाया। Quantum Gate पर वापस जाएं, या किसी भी समय दौरे को दोबारा चलाएं।","bn":"আপনি এটি মেইন গেট, মিশন কন্ট্রোল এবং Angel DAO দিয়ে তৈরি করেছেন। Quantum Gate-এ ফিরে যান, অথবা যে কোনো সময় ট্যুর রিপ্লে করুন।","ur":"آپ نے اسے مین گیٹ، مشن کنٹرول اور Angel DAO کے ذریعے بنایا۔ Quantum Gate پر واپس جائیں، یا کسی بھی وقت ٹور کو دوبارہ چلائیں۔","zh":"您成功通过了正门、任务控制中心和 Angel DAO。返回Quantum Gate，或随时重播游览。","zh-TW":"您成功通過了正門、任務控制中心和 Angel DAO。返回Quantum Gate，或隨時重播遊覽。","ja":"正門、ミッションコントロール、そしてAngel DAOを通過しました。 Quantum Gate に戻るか、いつでもツアーを再生できます。","ko":"Main Gate, Mission Control, Angel DAO를 통과했습니다. Quantum Gate로 돌아가거나 언제든지 둘러보기를 다시 재생하세요.","vi":"Bạn đã vượt qua Cổng chính, Kiểm soát nhiệm vụ và Angel DAO. Quay lại Quantum Gate hoặc phát lại chuyến tham quan bất cứ lúc nào.","th":"คุณผ่านประตูหลัก, การควบคุมภารกิจ และ Angel DAOได้ กลับไปที่ Quantum Gate หรือเล่นทัวร์ชมซ้ำได้ทุกเมื่อ","id":"Anda berhasil melewati Gerbang Utama, Kontrol Misi, dan Angel DAO. Kembali ke Quantum Gate, atau putar ulang turnya kapan saja.","ms":"Anda berjaya melalui Pintu Utama, Kawalan Misi dan Angel DAO. Kembali ke Quantum Gate, atau mainkan semula lawatan pada bila-bila masa.","tl":"Nakarating ka sa Main Gate, Mission Control, at Angel DAO. Bumalik sa Quantum Gate, o i-replay ang tour anumang oras.","sv":"Du tog dig igenom Main Gate, Mission Control och Angel DAO. Gå tillbaka till Quantum Gate eller spela om turnén när som helst."},"Take the Tour":{"es":"Haz el recorrido","pt":"Faça o passeio","fr":"Faites le tour","de":"Nehmen Sie an der Tour teil","it":"Fai il giro","nl":"Neem de rondleiding","ru":"Совершите экскурсию","uk":"Здійсніть тур","pl":"Wybierz się na wycieczkę","tr":"Tura Katılın","ar":"خذ الجولة","hi":"भ्रमण पर जाएं","bn":"ট্যুর নিন","ur":"ٹور لیں۔","zh":"参加游览","zh-TW":"參加遊覽","ja":"ツアーに参加する","ko":"둘러보기","vi":"Đi tham quan","th":"ทัวร์","id":"Ikuti Tur","ms":"Ikuti Lawatan","tl":"Sumakay sa Tour","sv":"Ta turen"},"Skip":{"es":"Omitir","pt":"Pular","fr":"Passer","de":"Überspringen","it":"Salta","nl":"Overslaan","ru":"Пропустить","uk":"Пропустити","pl":"Pomiń","tr":"Atla","ar":"تخطي","hi":"छोड़ें","bn":"এড়িয়ে যান","ur":"چھوڑیں","zh":"跳过","zh-TW":"跳過","ja":"スキップ","ko":"건너뛰기","vi":"Bỏ qua","th":"ข้าม","id":"Lewati","ms":"Langkau","tl":"Laktawan","sv":"Hoppa över"},"Finish Tour":{"es":"Terminar el recorrido","pt":"Terminar passeio","fr":"Terminer la visite","de":"Tour beenden","it":"Termina il giro","nl":"Rondleiding voltooien","ru":"Завершить тур","uk":"Завершити тур","pl":"Zakończ wycieczkę","tr":"Turu Bitir","ar":"إنهاء الجولة","hi":"यात्रा समाप्त करें","bn":"সফর শেষ করুন","ur":"ٹور ختم کریں۔","zh":"完成游览","zh-TW":"完成遊覽","ja":"ツアーを終了する","ko":"투어 종료","vi":"Kết thúc chuyến tham quan","th":"จบทัวร์","id":"Selesaikan Tur","ms":"Selesai Lawatan","tl":"Tapusin ang Paglilibot","sv":"Avsluta turnén"},"Welcome aboard":{"es":"Bienvenido a bordo","pt":"Bem-vindo a bordo","fr":"Bienvenue à bord","de":"Willkommen an Bord","it":"Benvenuto a bordo","nl":"Welkom aan boord","ru":"Добро пожаловать на борт","uk":"Ласкаво просимо на борт","pl":"Witamy na pokładzie","tr":"Aramıza hoş geldiniz","ar":"مرحبا بكم على متن الطائرة","hi":"नाव पर स्वागत है","bn":"জাহাজে স্বাগতম","ur":"جہاز میں خوش آمدید","zh":"欢迎登机","zh-TW":"歡迎登機","ja":"ようこそ","ko":"탑승을 환영합니다","vi":"Chào mừng lên tàu","th":"ยินดีต้อนรับบนเรือ","id":"Selamat datang","ms":"Selamat menaiki kapal","tl":"Maligayang pagdating sakay","sv":"Välkommen ombord"},"Welcome to Quantum Gate. This is your flight guide for the bridge, the eight worlds, and the pages around them.":{"es":"Bienvenido a Quantum Gate. Esta es tu guía de vuelo para el puente, los ocho mundos y las páginas que los rodean.","pt":"Bem-vindo ao Quantum Gate. Este é o seu guia de voo para a ponte, os oito mundos e as páginas ao seu redor.","fr":"Bienvenue à Quantum Gate. Ceci est votre guide de vol pour le pont, les huit mondes et les pages qui les entourent.","de":"Willkommen bei Quantum Gate. Dies ist Ihr Flugführer für die Brücke, die acht Welten und die Seiten um sie herum.","it":"Benvenuti a Quantum Gate. Questa è la tua guida di volo per il ponte, gli otto mondi e le pagine che li circondano.","nl":"Welkom bij Quantum Gate. Dit is je vluchtgids voor de brug, de acht werelden en de pagina's eromheen.","ru":"Добро пожаловать в Quantum Gate. Это ваш путеводитель по мосту, восьми мирам и страницам вокруг них.","uk":"Ласкаво просимо до Quantum Gate. Це ваш путівник по місту, восьми світам і сторінкам навколо них.","pl":"Witamy w Quantum Gate. To jest Twój przewodnik po moście, ośmiu światach i otaczających je stronach.","tr":"Quantum Gate'a hoş geldiniz. Bu, köprü, sekiz dünya ve bunların etrafındaki sayfalar için uçuş rehberinizdir.","ar":"مرحبا بكم في Quantum Gate. هذا هو دليل رحلتك إلى الجسر والعوالم الثمانية والصفحات المحيطة بها.","hi":"Quantum Gate में आपका स्वागत है। यह पुल, आठ दुनियाओं और उनके आस-पास के पन्नों के लिए आपकी उड़ान मार्गदर्शिका है।","bn":"Quantum Gate-এ স্বাগতম। সেতু, আটটি বিশ্ব এবং তাদের চারপাশের পৃষ্ঠাগুলির জন্য এটি আপনার ফ্লাইট গাইড।","ur":"Quantum Gate میں خوش آمدید۔ یہ پل، آٹھ جہانوں اور ان کے ارد گرد کے صفحات کے لیے آپ کی فلائٹ گائیڈ ہے۔","zh":"欢迎来到Quantum Gate。这是您的桥梁、八个世界以及它们周围的页面的飞行指南。","zh-TW":"歡迎來到Quantum Gate。這是您的橋樑、八個世界以及它們周圍的頁面的飛行指南。","ja":"Quantum Gateへようこそ。これは、橋、8 つの世界、およびその周辺のページへのフライト ガイドです。","ko":"Quantum Gate에 오신 것을 환영합니다. 이것은 다리, 여덟 세계, 그리고 그 주변 페이지에 대한 비행 가이드입니다.","vi":"Chào mừng đến với Quantum Gate. Đây là hướng dẫn chuyến bay của bạn về cây cầu, tám thế giới và các trang xung quanh chúng.","th":"ยินดีต้อนรับสู่ Quantum Gate นี่คือคู่มือการบินของคุณเกี่ยวกับสะพาน โลกทั้งแปด และหน้าต่างๆ รอบตัว","id":"Selamat datang di Quantum Gate. Ini adalah panduan penerbangan Anda untuk jembatan, delapan dunia, dan halaman di sekitarnya.","ms":"Selamat datang ke Quantum Gate. Ini adalah panduan penerbangan anda untuk jambatan, lapan dunia dan halaman di sekelilingnya.","tl":"Maligayang pagdating sa Quantum Gate. Ito ang iyong gabay sa paglipad para sa tulay, ang walong mundo, at ang mga pahina sa kanilang paligid.","sv":"Välkommen till Quantum Gate. Det här är din flygguide för bron, de åtta världarna och sidorna runt dem."},"Look up top — language, live testnet, and Mission Control live here.":{"es":"Busque arriba: idioma, testnet en vivo y Mission Control en vivo aquí.","pt":"Procure no topo - idioma, testnet ao vivo e Controle de Missão ao vivo aqui.","fr":"Recherchez en haut : la langue, le testnet en direct et Mission Control en direct ici.","de":"Schauen Sie oben nach – Sprache, Live-Testnetz und Mission Control live hier.","it":"Cerca in alto: lingua, testnet live e Mission Control live qui.","nl":"Kijk bovenaan: taal, live testnet en Mission Control live hier.","ru":"Посмотрите вверху — здесь живут язык, живая тестовая сеть и Центр управления полетами.","uk":"Подивіться вгору — тут живуть мова, тестова мережа в реальному часі та контроль польотів.","pl":"Spójrz na górę — język, sieć testowa na żywo i kontrola misji znajdują się tutaj.","tr":"Yukarıya bakın — dil, canlı test ağı ve Görev Kontrolü burada canlı.","ar":"ابحث عن الأعلى - اللغة وشبكة الاختبار المباشرة والتحكم في المهمة مباشرة هنا.","hi":"ऊपर देखें - भाषा, लाइव टेस्टनेट और मिशन कंट्रोल यहां लाइव हैं।","bn":"উপরে দেখুন — ভাষা, লাইভ টেস্টনেট, এবং মিশন কন্ট্রোল এখানে লাইভ।","ur":"اوپر دیکھیں — زبان، لائیو ٹیسٹ نیٹ، اور مشن کنٹرول یہاں لائیو۔","zh":"查找顶部 — 语言、实时测试网和任务控制实时在这里。","zh-TW":"尋找頂部 — 語言、即時測試網和任務控制即時在這裡。","ja":"上部を参照してください — 言語、ライブ テストネット、および Mission Control がここに存在します。","ko":"상단을 찾아보세요 — 언어, 라이브 테스트넷, Mission Control이 여기에 있습니다.","vi":"Tra cứu trên cùng — ngôn ngữ, mạng thử nghiệm trực tiếp và Kiểm soát nhiệm vụ trực tiếp tại đây.","th":"ค้นหาด้านบน — ภาษา, เครือข่ายทดสอบสด และ Mission Control ถ่ายทอดสดที่นี่","id":"Cari di bagian atas — bahasa, testnet langsung, dan Kontrol Misi langsung di sini.","ms":"Cari di atas — bahasa, testnet langsung dan Kawalan Misi secara langsung di sini.","tl":"Hanapin sa itaas — live na wika, live testnet, at Mission Control dito.","sv":"Slå upp på toppen - språk, live testnät och Mission Control live här."},"Thirteen tokens, one picker":{"es":"Trece fichas, un recolector","pt":"Treze tokens, um selecionador","fr":"Treize jetons, un sélecteur","de":"Dreizehn Token, ein Picker","it":"Tredici gettoni, un raccoglitore","nl":"Dertien tokens, één plukker","ru":"Тринадцать жетонов, один сборщик","uk":"Тринадцять жетонів, один підбирач","pl":"Trzynaście żetonów, jeden selektor","tr":"On üç jeton, bir seçici","ar":"ثلاثة عشر رمزًا، ومنتقي واحد","hi":"तेरह टोकन, एक बीनने वाला","bn":"তেরো টোকেন, এক পিকার","ur":"تیرہ ٹوکن، ایک چننے والا","zh":"十三个令牌，一个选择器","zh-TW":"十三個令牌，一個選擇器","ja":"トークン 13 個、ピッカー 1 人","ko":"토큰 13개, 선택기 1개","vi":"Mười ba thẻ, một người chọn","th":"โทเค็นสิบสามหนึ่งตัวเลือก","id":"Tiga belas token, satu pemetik","ms":"Tiga belas token, satu pemetik","tl":"Labing tatlong token, isang picker","sv":"Tretton polletter, en plockare"},"Open the token picker to switch between all 13 listed tokens, including FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP, and more. Your pick carries across the tabs.":{"es":"Abra el selector de fichas para cambiar entre las 13 fichas enumeradas, incluidas FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP y más. Su elección se transmite a través de las pestañas.","pt":"Abra o seletor de tokens para alternar entre todos os 13 tokens listados, incluindo FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP e muito mais. Sua escolha é transmitida pelas guias.","fr":"Ouvrez le sélecteur de jetons pour basculer entre les 13 jetons répertoriés, notamment FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP, et plus encore. Votre choix s'étend à travers les onglets.","de":"Öffnen Sie die Token-Auswahl, um zwischen allen 13 aufgelisteten Token zu wechseln, einschließlich FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP und mehr. Ihre Auswahl wird über die Registerkarten übertragen.","it":"Apri il selettore gettoni per passare da uno all'altro dei 13 gettoni elencati, inclusi FUZZY, XMEMES, Cucciolo che abbaia, ARMY, PROFIT, SEAL, DROP e altri. La tua scelta si estende a tutte le schede.","nl":"Open de tokenkiezer om te schakelen tussen alle 13 vermelde tokens, waaronder FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP en meer. Uw keuze loopt over de tabbladen.","ru":"Откройте средство выбора токенов, чтобы переключаться между всеми 13 перечисленными токенами, включая FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP и другие. Ваш выбор будет перенесен на все вкладки.","uk":"Відкрийте засіб вибору маркерів, щоб перемикатися між усіма 13 переліченими маркерами, зокрема FUZZY, XMEMES, Щеня, що гавкає, ARMY, PROFIT, SEAL, DROP тощо. Ваш вибір переноситься на вкладки.","pl":"Otwórz selektor tokenów, aby przełączać się pomiędzy wszystkimi 13 wymienionymi tokenami, w tym FUZZY, XMEMES, Szczekający Szczeniak, ARMY, PROFIT, SEAL, DROP i nie tylko. Twój wybór będzie przenosił się po zakładkach.","tr":"FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP ve daha fazlası dahil olmak üzere listelenen 13 jeton arasında geçiş yapmak için jeton seçiciyi açın. Seçiminiz sekmeler arasında taşınır.","ar":"افتح منتقي الرمز المميز للتبديل بين جميع الرموز الثلاثة عشر المدرجة، بما في ذلك FUZZY، XMEMES، Barking Puppy، ARMY، PROFIT، SEAL، DROP، والمزيد. يتم اختيارك عبر علامات التبويب.","hi":"FUZZY, XMEMES, बार्किंग पपी, ARMY, PROFIT, SEAL, DROP, और अधिक सहित सभी 13 सूचीबद्ध टोकन के बीच स्विच करने के लिए टोकन पिकर खोलें। आपकी पसंद सभी टैब पर होती है।","bn":"FUZZY, XMEMES, বার্কিং পপি, ARMY, PROFIT, SEAL, DROP এবং আরও অনেক কিছু সহ সমস্ত 13টি তালিকাভুক্ত টোকেনের মধ্যে স্যুইচ করতে টোকেন পিকার খুলুন৷ আপনার বাছাই ট্যাব জুড়ে বহন করে.","ur":"FUZZY، XMEMES، Barking Puppy، ARMY، PROFIT، SEAL، DROP، اور مزید سمیت تمام 13 درج کردہ ٹوکنز کے درمیان سوئچ کرنے کے لیے ٹوکن چننے والے کو کھولیں۔ آپ کا انتخاب تمام ٹیبز پر ہوتا ہے۔","zh":"打开令牌选择器可在所有 13 个列出的令牌之间切换，包括 FUZZY、XMEMES、Barking Puppy、ARMY、PROFIT、SEAL、DROP 等。您的选择会跨越选项卡。","zh-TW":"打开令牌选择器可在所有 13 个列出的令牌之间切换，包括 FUZZY、XMEMES、Barking Puppy、ARMY、PROFIT、SEAL、DROP 等。您的選擇會跨越選項卡。","ja":"トークン ピッカーを開いて、FUZZY、XMEMES、Barking Puppy、ARMY、PROFIT、SEAL、DROP など、リストされている 13 個のトークンすべてを切り替えます。あなたの選択はタブ全体に反映されます。","ko":"토큰 선택기를 열어 FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP 등을 포함한 13개의 나열된 토큰 사이를 전환하세요. 귀하의 선택은 탭 전체에 걸쳐 전달됩니다.","vi":"Mở bộ chọn mã thông báo để chuyển đổi giữa tất cả 13 mã thông báo được liệt kê, bao gồm FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP, v.v. Lựa chọn của bạn được thực hiện trên các tab.","th":"เปิดตัวเลือกโทเค็นเพื่อสลับระหว่างโทเค็นทั้งหมด 13 รายการ รวมถึง FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP และอีกมากมาย การเลือกของคุณดำเนินการผ่านแท็บ","id":"Buka pemilih token untuk beralih di antara 13 token yang terdaftar, termasuk FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP, dan banyak lagi. Pilihan Anda tersebar di seluruh tab.","ms":"Buka pemilih token untuk bertukar antara kesemua 13 token yang disenaraikan, termasuk FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP dan banyak lagi. Pilihan anda merentasi tab.","tl":"Buksan ang tagapili ng token upang lumipat sa pagitan ng lahat ng 13 nakalistang token, kabilang ang FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP, at higit pa. Ang iyong pinili ay nagdadala sa mga tab.","sv":"Öppna tokenväljaren för att växla mellan alla 13 listade tokens, inklusive FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP och mer. Ditt val bär över flikarna."},"Try the Select Token button, or just watch along.":{"es":"Pruebe el botón Seleccionar token o simplemente mire.","pt":"Experimente o botão Selecionar token ou apenas assista.","fr":"Essayez le bouton Sélectionner un jeton ou regardez simplement.","de":"Probieren Sie die Schaltfläche „Token auswählen“ aus oder schauen Sie einfach zu.","it":"Prova il pulsante Seleziona token o semplicemente guarda.","nl":"Probeer de knop Selecteer Token, of kijk gewoon mee.","ru":"Попробуйте нажать кнопку «Выбрать токен» или просто посмотрите.","uk":"Спробуйте кнопку «Вибрати маркер» або просто дивіться.","pl":"Wypróbuj przycisk Wybierz token lub po prostu oglądaj dalej.","tr":"Token Seç düğmesini deneyin veya sadece izleyin.","ar":"جرب زر تحديد الرمز المميز، أو شاهده فقط.","hi":"टोकन चुनें बटन आज़माएं, या बस देखते रहें।","bn":"টোকেন নির্বাচন করুন বোতামটি ব্যবহার করে দেখুন, অথবা শুধু দেখুন।","ur":"منتخب ٹوکن بٹن کو آزمائیں، یا صرف ساتھ دیکھیں۔","zh":"尝试“选择令牌”按钮，或者只是观看。","zh-TW":"嘗試“選擇令牌”按鈕，或只是觀看。","ja":"[トークンの選択] ボタンを試してみるか、ただ見てください。","ko":"토큰 선택 버튼을 사용해 보거나 그냥 시청해 보세요.","vi":"Hãy thử nút Chọn mã thông báo hoặc chỉ xem theo.","th":"ลองใช้ปุ่มเลือกโทเค็นหรือดูตามเลย","id":"Coba tombol Pilih Token, atau tonton saja.","ms":"Cuba butang Pilih Token, atau tonton sahaja bersama.","tl":"Subukan ang button na Piliin ang Token, o manood na lang.","sv":"Prova knappen Välj token eller titta bara med."},"Bridge: lock and release":{"es":"Puente: bloquear y soltar","pt":"Ponte: bloquear e liberar","fr":"Pont : verrouillage et déverrouillage","de":"Brücke: Sperren und Lösen","it":"Ponte: blocca e rilascia","nl":"Brug: vergrendelen en loslaten","ru":"Мост: заблокировать и отпустить","uk":"Міст: заблокувати та відпустити","pl":"Mostek: zablokuj i zwolnij","tr":"Köprü: kilitle ve bırak","ar":"الجسر: القفل والإفراج","hi":"ब्रिज: लॉक करें और रिलीज़ करें","bn":"সেতু: লক এবং মুক্তি","ur":"برج: تالا لگا اور رہائی","zh":"桥：锁定和释放","zh-TW":"橋：鎖定和釋放","ja":"ブリッジ: ロックとリリース","ko":"브리지: 잠금 및 해제","vi":"Cầu: khóa và phát hành","th":"สะพาน: ล็อคและปล่อย","id":"Jembatan: kunci dan lepaskan","ms":"Jambatan: kunci dan lepaskan","tl":"Bridge: i-lock at bitawan","sv":"Bro: lås och släpp"},"Start Tour":{"es":"Iniciar recorrido","pt":"Iniciar passeio","fr":"Démarrer la visite","de":"Tour starten","it":"Inizia il giro","nl":"Rondleiding starten","ru":"Начать тур","uk":"Розпочати тур","pl":"Rozpocznij wycieczkę","tr":"Turu Başlat","ar":"ابدأ الجولة","hi":"दौरा शुरू करो","bn":"ট্যুর শুরু করুন","ur":"ٹور شروع کریں۔","zh":"开始游览","zh-TW":"開始遊覽","ja":"ツアーを開始する","ko":"투어 시작","vi":"Bắt đầu chuyến tham quan","th":"เริ่มทัวร์","id":"Mulai Tur","ms":"Mulakan Lawatan","tl":"Simulan ang Paglilibot","sv":"Starta turnén"},"This page":{"es":"esta pagina","pt":"Esta página","fr":"Cette page","de":"Diese Seite","it":"Questa pagina","nl":"Deze pagina","ru":"Эта страница","uk":"Ця сторінка","pl":"Ta strona","tr":"Bu sayfa","ar":"هذه الصفحة","hi":"यह पृष्ठ","bn":"এই পাতা","ur":"یہ صفحہ","zh":"本页","zh-TW":"本頁","ja":"このページ","ko":"이 페이지","vi":"Trang này","th":"หน้านี้","id":"Halaman ini","ms":"Halaman ini","tl":"Ang pahinang ito","sv":"Denna sida"},"Full 3-page tour":{"es":"Tour completo de 3 páginas","pt":"Tour completo de 3 páginas","fr":"Visite complète de 3 pages","de":"Vollständige 3-seitige Tour","it":"Tour completo di 3 pagine","nl":"Volledige rondleiding van 3 pagina's","ru":"Полный трехстраничный тур","uk":"Повний 3-сторінковий тур","pl":"Pełna 3-stronicowa wycieczka","tr":"Tam 3 sayfalık tur","ar":"جولة كاملة من 3 صفحات","hi":"पूरा 3 पेज का दौरा","bn":"সম্পূর্ণ 3-পৃষ্ঠা সফর","ur":"مکمل 3 صفحات کا دورہ","zh":"完整的 3 页导览","zh-TW":"完整的 3 頁導覽","ja":"全 3 ページのツアー","ko":"전체 3페이지 둘러보기","vi":"Chuyến tham quan đầy đủ 3 trang","th":"ทัวร์ 3 หน้าเต็ม","id":"Tur 3 halaman penuh","ms":"Lawatan penuh 3 halaman","tl":"Buong 3-pahinang paglilibot","sv":"Hel 3-sidig rundtur"},"Voice starts when you press Start Tour.":{"es":"La voz comienza cuando presionas Iniciar recorrido.","pt":"A voz começa quando você pressiona Iniciar Tour.","fr":"La voix démarre lorsque vous appuyez sur Démarrer la visite.","de":"Die Sprachausgabe beginnt, wenn Sie „Tour starten“ drücken.","it":"La voce si avvia quando si preme Avvia tour.","nl":"De stem begint wanneer u op Start Tour drukt.","ru":"Голос запускается, когда вы нажимаете «Начать тур».","uk":"Голос запускається, коли ви натискаєте «Почати огляд».","pl":"Głos rozpoczyna się po naciśnięciu przycisku Rozpocznij wycieczkę.","tr":"Turu Başlat'a bastığınızda ses başlar.","ar":"يبدأ الصوت عند الضغط على ابدأ الجولة.","hi":"जब आप स्टार्ट टूर दबाते हैं तो आवाज शुरू हो जाती है।","bn":"আপনি স্টার্ট ট্যুর প্রেস করলে ভয়েস শুরু হয়।","ur":"جب آپ اسٹارٹ ٹور دباتے ہیں تو آواز شروع ہوتی ہے۔","zh":"当您按“开始游览”时，就会开始语音。","zh-TW":"當您按下「開始遊覽」時，就會開始語音。","ja":"「ツアー開始」を押すと音声が始まります。","ko":"투어 시작을 누르면 음성이 시작됩니다.","vi":"Giọng nói bắt đầu khi bạn nhấn Bắt đầu chuyến tham quan.","th":"เสียงจะเริ่มเมื่อคุณกดเริ่มทัวร์","id":"Suara dimulai saat Anda menekan Mulai Tur.","ms":"Suara bermula apabila anda menekan Mulakan Lawatan.","tl":"Magsisimula ang boses kapag pinindot mo ang Start Tour.","sv":"Rösten startar när du trycker på Start Tour."},"A short guided spin with a voice briefing. Start on this page, jump to another, or fly the full three-page tour.":{"es":"Un breve giro guiado con instrucciones de voz. Comience en esta página, salte a otra o realice el recorrido completo de tres páginas.","pt":"Um breve giro guiado com instruções de voz. Comece nesta página, pule para outra ou faça o tour completo de três páginas.","fr":"Une courte rotation guidée avec un briefing vocal. Commencez sur cette page, passez à une autre ou parcourez la visite guidée complète de trois pages.","de":"Eine kurze geführte Tour mit gesprochener Einweisung. Beginnen Sie auf dieser Seite, springen Sie zu einer anderen oder fliegen Sie die komplette dreiseitige Tour durch.","it":"Una breve rotazione guidata con briefing vocale. Inizia da questa pagina, passa a un'altra o fai il tour completo di tre pagine.","nl":"Een korte begeleide draai met gesproken instructies. Begin op deze pagina, ga naar een andere of vlieg de volledige tour van drie pagina's.","ru":"Короткое вращение с голосовым инструктажем. Начните с этой страницы, перейдите на другую или просмотрите полный трехстраничный тур.","uk":"Коротке обертання під керівництвом із голосовим інструктажем. Почніть із цієї сторінки, перейдіть до іншої або пройдіть повний тристорінковий тур.","pl":"Krótka przejażdżka z przewodnikiem z odprawą głosową. Zacznij od tej strony, przejdź do innej lub obejrzyj pełną, trzystronicową wycieczkę.","tr":"Sesli brifing ile kısa, rehberli bir dönüş. Bu sayfadan başlayın, diğerine geçin veya üç sayfalık turun tamamını uçun.","ar":"جولة إرشادية قصيرة مع إحاطة صوتية. ابدأ من هذه الصفحة، أو انتقل إلى أخرى، أو قم بالسفر في الجولة الكاملة المكونة من ثلاث صفحات.","hi":"वॉयस ब्रीफिंग के साथ एक संक्षिप्त निर्देशित स्पिन। इस पेज से शुरू करें, दूसरे पर जाएं, या पूरे तीन पेज का दौरा करें।","bn":"একটি ভয়েস ব্রিফিং সহ একটি সংক্ষিপ্ত নির্দেশিত স্পিন। এই পৃষ্ঠায় শুরু করুন, অন্যটিতে ঝাঁপ দিন, অথবা সম্পূর্ণ তিন-পৃষ্ঠার সফরে যান।","ur":"صوتی بریفنگ کے ساتھ ایک مختصر گائیڈڈ اسپن۔ اس صفحہ سے شروع کریں، دوسرے پر جائیں، یا مکمل تین صفحات کا دورہ کریں۔","zh":"带有语音简报的简短引导旋转。从这一页开始，跳到另一页，或者浏览完整的三页浏览。","zh-TW":"帶有語音簡報的簡短引導旋轉。从这一页开始，跳到另一页，或者浏览完整的三页浏览。","ja":"音声ブリーフィング付きの短いガイド付きスピン。このページから開始して、別のページにジャンプするか、3 ページ全体のツアーに移動してください。","ko":"음성 브리핑이 포함된 짧은 안내 스핀입니다. 이 페이지에서 시작하거나, 다른 페이지로 이동하거나, 3페이지로 구성된 전체 둘러보기를 살펴보세요.","vi":"Một vòng quay có hướng dẫn ngắn với phần tóm tắt bằng giọng nói. Bắt đầu trên trang này, chuyển sang trang khác hoặc thực hiện chuyến tham quan đầy đủ ba trang.","th":"การหมุนรอบพร้อมเสียงบรรยายสรุปสั้นๆ เริ่มต้นจากหน้านี้ ข้ามไปยังหน้าอื่น หรือบินชมทัวร์สามหน้าเต็ม","id":"Putaran terpandu singkat dengan pengarahan suara. Mulai dari halaman ini, lompat ke halaman lain, atau ikuti tur tiga halaman penuh.","ms":"Putaran berpandu pendek dengan taklimat suara. Mulakan pada halaman ini, lompat ke halaman lain, atau terbangkan lawatan penuh tiga halaman.","tl":"Isang maikling guided spin na may voice briefing. Magsimula sa pahinang ito, lumipat sa isa pa, o lumipad sa buong tatlong pahinang paglilibot.","sv":"En kort guidad snurr med röstbriefing. Börja på den här sidan, hoppa till en annan eller flyg hela tre-sidiga rundturen."},"Tour":{"es":"Recorrido","pt":"Percorrer","fr":"Tournée","de":"Tour","it":"Tour","nl":"Tour","ru":"Тур","uk":"Тур","pl":"Wycieczka","tr":"Tur","ar":"رحلة","hi":"यात्रा","bn":"সফর","ur":"ٹور","zh":"旅游","zh-TW":"旅遊","ja":"ツアー","ko":"관광","vi":"Chuyến du lịch","th":"การท่องเที่ยว","id":"Wisata","ms":"Lawatan","tl":"Paglilibot","sv":"Tur"},"Want a quick tour?":{"es":"¿Quieres un recorrido rápido?","pt":"Quer um tour rápido?","fr":"Envie d'une visite rapide ?","de":"Lust auf eine kurze Tour?","it":"Vuoi un tour veloce?","nl":"Zin in een korte rondleiding?","ru":"Хотите короткую экскурсию?","uk":"Хочете коротку екскурсію?","pl":"Chcesz krótką wycieczkę?","tr":"Hızlı bir tur ister misiniz?","ar":"هل تريد جولة سريعة؟","hi":"क्या आप एक छोटा टूर चाहते हैं?","bn":"একটি দ্রুত ট্যুর চান?","ur":"کیا آپ مختصر ٹور چاہتے ہیں؟","zh":"想快速参观一下吗？","zh-TW":"想快速參觀一下嗎？","ja":"簡単なツアーをご希望ですか？","ko":"빠른 둘러보기를 원하시나요?","vi":"Bạn muốn tham quan nhanh?","th":"ต้องการทัวร์สั้นๆ ไหม?","id":"Ingin tur singkat?","ms":"Mahukan lawatan pantas?","tl":"Gusto mo ba ng mabilis na tour?","sv":"Vill du ha en snabb rundtur?"},"Take a short guided spin around Quantum Gate, with a voice briefing for every stop.":{"es":"Haz un breve recorrido guiado por Quantum Gate, con una explicación de voz en cada parada.","pt":"Faça um breve passeio guiado pelo Quantum Gate, com uma explicação em voz em cada parada.","fr":"Faites une courte visite guidée de Quantum Gate, avec un briefing vocal à chaque étape.","de":"Machen Sie eine kurze geführte Tour durch Quantum Gate, mit einer Sprachansage an jeder Station.","it":"Fai un breve tour guidato di Quantum Gate, con una spiegazione vocale a ogni tappa.","nl":"Maak een korte rondleiding door Quantum Gate, met een gesproken uitleg bij elke stop.","ru":"Совершите короткую экскурсию по Quantum Gate с голосовым рассказом на каждой остановке.","uk":"Здійсніть коротку екскурсію Quantum Gate з голосовим поясненням на кожній зупинці.","pl":"Odbądź krótką wycieczkę z przewodnikiem po Quantum Gate, z głosowym omówieniem na każdym przystanku.","tr":"Quantum Gate çevresinde kısa bir rehberli tur yapın; her durakta sesli anlatım var.","ar":"قم بجولة إرشادية قصيرة في Quantum Gate، مع شرح صوتي عند كل محطة.","hi":"Quantum Gate का छोटा गाइडेड टूर करें, हर पड़ाव पर आवाज़ में जानकारी के साथ।","bn":"Quantum Gate-এর একটি ছোট গাইডেড ট্যুর নিন, প্রতিটি স্টপে ভয়েস ব্রিফিংসহ।","ur":"Quantum Gate کا مختصر گائیڈڈ ٹور کریں، ہر اسٹاپ پر آواز کی وضاحت کے ساتھ۔","zh":"快速导览 Quantum Gate，每一站都有语音讲解。","zh-TW":"快速導覽 Quantum Gate，每一站都有語音講解。","ja":"Quantum Gate を短くガイド付きで巡り、各ストップで音声案内を聞けます。","ko":"Quantum Gate를 짧게 안내와 함께 둘러보고, 각 정류장에서 음성 안내를 들을 수 있습니다.","vi":"Tham quan nhanh có hướng dẫn quanh Quantum Gate, với thuyết minh bằng giọng nói ở mỗi điểm dừng.","th":"ชม Quantum Gate แบบมีไกด์สั้นๆ พร้อมคำบรรยายเสียงในทุกจุด","id":"Ikuti tur singkat berpemandu di Quantum Gate, dengan penjelasan suara di setiap perhentian.","ms":"Ikuti lawatan berpandu ringkas di Quantum Gate, dengan penerangan suara di setiap hentian.","tl":"Maglibot nang mabilis sa Quantum Gate na may gabay, at may voice briefing sa bawat hintuan.","sv":"Ta en kort guidad tur runt Quantum Gate, med en röstgenomgång vid varje stopp."},"Flight Guide":{"es":"Guía de vuelo","pt":"Guia de voo","fr":"Guide de vol","de":"Flugguide","it":"Guida di volo","nl":"Vluchtgids","ru":"Путеводитель полёта","uk":"Путівник польоту","pl":"Przewodnik lotu","tr":"Uçuş rehberi","ar":"دليل الرحلة","hi":"उड़ान गाइड","bn":"ফ্লাইট গাইড","ur":"پرواز گائیڈ","zh":"飞行指南","zh-TW":"飛行指南","ja":"フライトガイド","ko":"비행 가이드","vi":"Hướng dẫn chuyến bay","th":"คู่มือการบิน","id":"Panduan penerbangan","ms":"Panduan penerbangan","tl":"Gabay sa paglipad","sv":"Flygguide"},"On Bridge, tokens lock in the origin vault and release one-for-one from the destination vault. Nothing is burned. The 0.50% bridge fee feeds each chain's liquidity pools.":{"es":"En Bridge, los tokens se bloquean en la bóveda de origen y se liberan uno a uno desde la bóveda de destino. No se quema nada. La tarifa de puente del 0,50 % alimenta los fondos de liquidez de cada cadena.","pt":"No Bridge, os tokens são bloqueados no cofre de origem e liberados um por um do cofre de destino. Nada é queimado. A taxa de ponte de 0,50% alimenta os pools de liquidez de cada rede.","fr":"Sur Bridge, les jetons sont verrouillés dans le coffre d'origine et libérés un pour un depuis le coffre de destination. Rien n'est brûlé. Les frais de pont de 0,50 % alimentent les pools de liquidité de chaque chaîne.","de":"Auf Bridge werden Token im Ursprungs-Tresor gesperrt und eins zu eins aus dem Ziel-Tresor freigegeben. Nichts wird verbrannt. Die Bridge-Gebühr von 0,50 % fließt in die Liquiditätspools jeder Chain.","it":"Su Bridge, i token vengono bloccati nel caveau di origine e rilasciati uno a uno dal caveau di destinazione. Nulla viene bruciato. La commissione bridge dello 0,50% alimenta i pool di liquidità di ogni chain.","nl":"Op Bridge worden tokens vergrendeld in de oorsprongskluis en één-op-één vrijgegeven uit de bestemmingskluis. Er wordt niets verbrand. De bridgekosten van 0,50% gaan naar de liquiditeitspools van elke chain.","ru":"В Bridge токены блокируются в хранилище исходной сети и выпускаются один к одному из хранилища сети назначения. Ничего не сжигается. Комиссия моста 0,50% направляется в пулы ликвидности каждой сети.","uk":"У Bridge токени блокуються у сховищі початкової мережі та вивільняються один до одного зі сховища мережі призначення. Нічого не спалюється. Комісія мосту 0,50% спрямовується до пулів ліквідності кожної мережі.","pl":"W Bridge tokeny są blokowane w skarbcu sieci źródłowej i uwalniane jeden do jednego ze skarbca sieci docelowej. Nic nie jest spalane. Opłata mostowa 0,50% zasila pule płynności każdej sieci.","tr":"Bridge'de tokenlar kaynak kasada kilitlenir ve hedef kasadan bire bir serbest bırakılır. Hiçbir şey yakılmaz. %0,50 köprü ücreti her zincirin likidite havuzlarını besler.","ar":"في Bridge، تُقفل الرموز في خزنة المصدر وتُحرَّر بنسبة واحد إلى واحد من خزنة الوجهة. لا يُحرق أي شيء. رسوم الجسر البالغة 0.50% تغذّي مجمعات السيولة في كل سلسلة.","hi":"Bridge पर, टोकन मूल वॉल्ट में लॉक होते हैं और गंतव्य वॉल्ट से एक-के-बदले-एक जारी होते हैं। कुछ भी बर्न नहीं किया जाता। 0.50% ब्रिज शुल्क हर चेन के लिक्विडिटी पूल में जाता है।","bn":"Bridge-এ, টোকেন উৎস ভল্টে লক হয় এবং গন্তব্য ভল্ট থেকে একের বদলে এক ছাড়া হয়। কিছুই বার্ন করা হয় না। ০.৫০% ব্রিজ ফি প্রতিটি চেইনের লিকুইডিটি পুলে যায়।","ur":"Bridge پر، ٹوکن اصل والٹ میں لاک ہوتے ہیں اور منزل کے والٹ سے ایک کے بدلے ایک جاری ہوتے ہیں۔ کچھ بھی برن نہیں کیا جاتا۔ 0.50% برج فیس ہر چین کے لیکویڈیٹی پولز میں جاتی ہے۔","zh":"在 Bridge 上，代币锁定在来源金库中，并从目标金库一对一释放。不会销毁任何代币。0.50% 的跨链桥费用注入每条链的流动性池。","zh-TW":"在 Bridge 上，代幣鎖定在來源金庫中，並從目標金庫一對一釋放。不會銷毀任何代幣。0.50% 的跨鏈橋費用注入每條鏈的流動性池。","ja":"Bridge では、トークンは送信元のボールトにロックされ、送信先のボールトから 1 対 1 で解放されます。何もバーンされません。0.50% のブリッジ手数料は各チェーンの流動性プールに充てられます。","ko":"Bridge에서는 토큰이 출발 체인 금고에 잠기고 도착 체인 금고에서 일대일로 해제됩니다. 아무것도 소각되지 않습니다. 0.50% 브리지 수수료는 각 체인의 유동성 풀에 사용됩니다.","vi":"Trên Bridge, token được khóa trong kho nguồn và được giải phóng một đổi một từ kho đích. Không có gì bị đốt. Phí cầu 0,50% được đưa vào các pool thanh khoản của từng chuỗi.","th":"บน Bridge โทเค็นจะถูกล็อกในห้องนิรภัยต้นทาง และปล่อยออกแบบหนึ่งต่อหนึ่งจากห้องนิรภัยปลายทาง ไม่มีการเผาโทเค็น ค่าธรรมเนียมบริดจ์ 0.50% จะเข้าสู่พูลสภาพคล่องของแต่ละเชน","id":"Di Bridge, token dikunci di brankas asal dan dilepaskan satu banding satu dari brankas tujuan. Tidak ada yang dibakar. Biaya bridge 0,50% masuk ke pool likuiditas setiap rantai.","ms":"Di Bridge, token dikunci dalam peti besi asal dan dilepaskan satu lawan satu dari peti besi destinasi. Tiada apa yang dibakar. Yuran jambatan 0.50% disalurkan ke kolam kecairan setiap rantaian.","tl":"Sa Bridge, naka-lock ang mga token sa vault ng pinagmulan at inilalabas nang isa-sa-isa mula sa vault ng destinasyon. Walang sinusunog. Ang 0.50% na bayarin sa bridge ay napupunta sa mga liquidity pool ng bawat chain.","sv":"På Bridge låses token i ursprungsvalvet och släpps en-till-en från destinationsvalvet. Inget bränns. Bryggavgiften på 0,50 % går till varje kedjas likviditetspooler."},"Step {n} of {total}":{"es":"Paso {n} de {total}","pt":"Etapa {n} de {total}","fr":"Étape {n} sur {total}","de":"Schritt {n} von {total}","it":"Passaggio {n} di {total}","nl":"Stap {n} van {total}","ru":"Шаг {n} из {total}","uk":"Крок {n} з {total}","pl":"Krok {n} z {total}","tr":"Adım {n} / {total}","ar":"الخطوة {n} من {total}","hi":"चरण {n} / {total}","bn":"ধাপ {n} / {total}","ur":"مرحلہ {n} از {total}","zh":"第 {n} 步，共 {total} 步","zh-TW":"第 {n} 步，共 {total} 步","ja":"ステップ {n} / {total}","ko":"{total}단계 중 {n}단계","vi":"Bước {n} / {total}","th":"ขั้นตอนที่ {n} จาก {total}","id":"Langkah {n} dari {total}","ms":"Langkah {n} daripada {total}","tl":"Hakbang {n} ng {total}","sv":"Steg {n} av {total}"},"Voice On":{"es":"Voz activada","pt":"Voz ativada","fr":"Voix activée","de":"Stimme an","it":"Voce attiva","nl":"Stem aan","ru":"Голос включён","uk":"Голос увімкнено","pl":"Głos włączony","tr":"Ses açık","ar":"الصوت مفعّل","hi":"आवाज़ चालू","bn":"ভয়েস চালু","ur":"آواز آن","zh":"语音开启","zh-TW":"語音開啟","ja":"音声オン","ko":"음성 켜짐","vi":"Bật giọng nói","th":"เปิดเสียง","id":"Suara aktif","ms":"Suara hidup","tl":"Naka-on ang boses","sv":"Röst på"},"Muted":{"es":"Silenciado","pt":"Silenciado","fr":"Muet","de":"Stumm","it":"Audio disattivato","nl":"Gedempt","ru":"Без звука","uk":"Без звуку","pl":"Wyciszony","tr":"Sessiz","ar":"مكتوم","hi":"म्यूट किया गया","bn":"নিঃশব্দ","ur":"خاموش","zh":"已静音","zh-TW":"已靜音","ja":"ミュート中","ko":"음소거됨","vi":"Đã tắt tiếng","th":"ปิดเสียง","id":"Dibisukan","ms":"Disenyapkan","tl":"Naka-mute","sv":"Ljud av"},"Replay":{"es":"Repetir","pt":"Repetir","fr":"Rejouer","de":"Wiederholen","it":"Ripeti","nl":"Opnieuw afspelen","ru":"Повторить","uk":"Повторити","pl":"Powtórz","tr":"Tekrarla","ar":"إعادة التشغيل","hi":"फिर से चलाएँ","bn":"আবার চালান","ur":"دوبارہ چلائیں","zh":"重播","zh-TW":"重播","ja":"もう一度再生","ko":"다시 듣기","vi":"Phát lại","th":"เล่นซ้ำ","id":"Putar ulang","ms":"Main semula","tl":"Ulitin","sv":"Spela upp igen"},"← Back":{"es":"← Atrás","pt":"← Voltar","fr":"← Retour","de":"← Zurück","it":"← Indietro","nl":"← Terug","ru":"← Назад","uk":"← Назад","pl":"← Wstecz","tr":"← Geri","ar":"→ رجوع","hi":"← वापस","bn":"← পিছনে","ur":"→ واپس","zh":"← 返回","zh-TW":"← 返回","ja":"← 戻る","ko":"← 뒤로","vi":"← Quay lại","th":"← ย้อนกลับ","id":"← Kembali","ms":"← Kembali","tl":"← Bumalik","sv":"← Tillbaka"},"Pages":{"es":"Páginas","pt":"Páginas","fr":"Pages","de":"Seiten","it":"Pagine","nl":"Pagina's","ru":"Страницы","uk":"Сторінки","pl":"Strony","tr":"Sayfalar","ar":"الصفحات","hi":"पृष्ठ","bn":"পৃষ্ঠাসমূহ","ur":"صفحات","zh":"页面","zh-TW":"頁面","ja":"ページ","ko":"페이지","vi":"Các trang","th":"หน้าต่างๆ","id":"Halaman","ms":"Halaman","tl":"Mga pahina","sv":"Sidor"},"Arrow keys move the guide. Esc closes it.":{"es":"Las flechas del teclado mueven la guía. Esc la cierra.","pt":"As setas do teclado movem o guia. Esc fecha.","fr":"Les flèches du clavier déplacent le guide. Échap le ferme.","de":"Die Pfeiltasten bewegen die Führung. Esc schließt sie.","it":"I tasti freccia spostano la guida. Esc la chiude.","nl":"De pijltjestoetsen verplaatsen de gids. Esc sluit hem.","ru":"Клавиши со стрелками переключают шаги гида. Esc закрывает его.","uk":"Клавіші зі стрілками перемикають кроки гіда. Esc закриває його.","pl":"Strzałki na klawiaturze przesuwają przewodnik. Esc go zamyka.","tr":"Ok tuşları rehberi ilerletir. Esc kapatır.","ar":"تحرك مفاتيح الأسهم الدليل. ويغلقه مفتاح Esc.","hi":"तीर कुंजियाँ गाइड को आगे-पीछे करती हैं। Esc इसे बंद करता है।","bn":"অ্যারো কী গাইডটি সরায়। Esc এটি বন্ধ করে।","ur":"تیر والے بٹن گائیڈ کو آگے پیچھے کرتے ہیں۔ Esc اسے بند کرتا ہے۔","zh":"方向键可切换导览步骤。Esc 可关闭导览。","zh-TW":"方向鍵可切換導覽步驟。Esc 可關閉導覽。","ja":"矢印キーでガイドを移動できます。Esc で閉じます。","ko":"화살표 키로 가이드를 이동합니다. Esc 키로 닫습니다.","vi":"Các phím mũi tên di chuyển hướng dẫn. Esc để đóng.","th":"ใช้ปุ่มลูกศรเพื่อเลื่อนคำแนะนำ และกด Esc เพื่อปิด","id":"Tombol panah menggerakkan panduan. Esc menutupnya.","ms":"Kekunci anak panah menggerakkan panduan. Esc menutupnya.","tl":"Inililipat ng mga arrow key ang gabay. Isinasara ito ng Esc.","sv":"Piltangenterna flyttar guiden. Esc stänger den."},"Replay Tour":{"es":"Repetir recorrido","pt":"Repetir tour","fr":"Revoir la visite","de":"Tour wiederholen","it":"Ripeti il tour","nl":"Rondleiding opnieuw","ru":"Повторить тур","uk":"Повторити тур","pl":"Powtórz przewodnik","tr":"Turu tekrarla","ar":"إعادة الجولة","hi":"टूर फिर से चलाएँ","bn":"ট্যুর আবার চালান","ur":"ٹور دوبارہ چلائیں","zh":"重新播放导览","zh-TW":"重新播放導覽","ja":"ツアーをもう一度見る","ko":"투어 다시 보기","vi":"Xem lại tour","th":"เล่นทัวร์ซ้ำ","id":"Ulangi tur","ms":"Ulang lawatan","tl":"Ulitin ang paglilibot","sv":"Kör turen igen"}};
  var TOUR_LANGS = ['en','es','pt','fr','de','it','nl','ru','uk','pl','tr','ar','hi','bn','ur','zh','zh-TW','ja','ko','vi','th','id','ms','tl','sv'];
  var SPEECH_TAGS = {
    en: 'en-US', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', nl: 'nl-NL',
    ru: 'ru-RU', uk: 'uk-UA', pl: 'pl-PL', tr: 'tr-TR', ar: 'ar-SA', hi: 'hi-IN', bn: 'bn-IN',
    ur: 'ur-PK', zh: 'zh-CN', 'zh-TW': 'zh-TW', ja: 'ja-JP', ko: 'ko-KR', vi: 'vi-VN', th: 'th-TH',
    id: 'id-ID', ms: 'ms-MY', tl: 'fil-PH', sv: 'sv-SE'
  };
  var tourLang = 'en';
  var tourView = 'step';
  var langWatchStarted = false;

  function normalizeTourLang(v) {
    if (!v) return null;
    var t = String(v).trim();
    if (!t) return null;
    var low = t.toLowerCase().replace(/_/g, '-');
    if (low === 'fil' || low.indexOf('fil-') === 0 || low.indexOf('tl') === 0) return 'tl';
    if (low === 'zh-tw' || low === 'zh-hant' || low === 'zh-hk') return 'zh-TW';
    if (low === 'zh' || low.indexOf('zh-') === 0) return 'zh';
    for (var i = 0; i < TOUR_LANGS.length; i++) if (TOUR_LANGS[i].toLowerCase() === low) return TOUR_LANGS[i];
    var base = low.split('-')[0];
    for (var j = 0; j < TOUR_LANGS.length; j++) if (TOUR_LANGS[j].toLowerCase() === base) return TOUR_LANGS[j];
    return null;
  }
  function detectTourLang() {
    var v = null;
    try { if (window.qgLang && typeof window.qgLang.get === 'function') v = window.qgLang.get(); } catch (e) {}
    if (!v) { try { v = localStorage.getItem('qg_lang'); } catch (e) {} }
    if (!v) { try { v = document.documentElement.getAttribute('lang'); } catch (e) {} }
    return normalizeTourLang(v) || 'en';
  }
  function tr(s) {
    if (tourLang === 'en' || s == null) return s;
    var row = TOUR_I18N[s];
    var v = row && row[tourLang];
    return v || s;
  }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function th(s) { return escHtml(tr(s)); }
  function stepBadgeText(n, total) {
    var tpl = tourLang === 'en' ? 'Step {n} of {total}' : ((TOUR_I18N['Step {n} of {total}'] || {})[tourLang] || 'Step {n} of {total}');
    return tpl.replace('{n}', String(n)).replace('{total}', String(total));
  }

  function translateLaunch() {
    if (!launch) return;
    var label = launch.querySelector('span:last-child');
    if (label) label.textContent = tr('Tour');
    launch.setAttribute('aria-label', tr('Take the tour'));
  }
  function translateWelcome() {
    var el = document.getElementById('qg-tour-welcome');
    if (!el) return;
    var badge = el.querySelector('.qg-tour-badge');
    var h = el.querySelector('#qg-tour-welcome-title');
    var p = el.querySelector('p');
    var go = el.querySelector('[data-welcome-tour]');
    var skip = el.querySelector('[data-welcome-skip]');
    if (badge) badge.textContent = tr('Flight Guide');
    if (h) h.textContent = tr('Want a quick tour?');
    if (p) p.textContent = tr('Take a short guided spin around Quantum Gate, with a voice briefing for every stop.');
    if (go) go.textContent = tr('Take the Tour');
    if (skip) skip.textContent = tr('Skip');
    el.setAttribute('lang', tourLang === 'zh' ? 'zh-CN' : tourLang);
    el.setAttribute('dir', (tourLang === 'ar' || tourLang === 'ur') ? 'rtl' : 'ltr');
  }
  function applyTourDir() {
    if (!root) return;
    root.setAttribute('lang', tourLang === 'zh' ? 'zh-CN' : tourLang);
    root.setAttribute('dir', (tourLang === 'ar' || tourLang === 'ur') ? 'rtl' : 'ltr');
  }

  /* Re-render whatever tour UI is open, in the current language. */
  function onTourLanguageMaybeChanged(force) {
    var next = detectTourLang();
    if (!force && next === tourLang) return;
    var changed = next !== tourLang;
    tourLang = next;
    translateLaunch();
    translateWelcome();
    applyTourDir();
    if (!state.open || !card) return;
    if (changed) stopAudio();
    if (tourView === 'picker') {
      renderPicker();
      place();
      return;
    }
    render();
    place();
    if (changed && state.voiceOn) playStepAudio();
  }
  function startLangWatch() {
    if (langWatchStarted) return;
    langWatchStarted = true;
    tourLang = detectTourLang();
    window.addEventListener('qg:language-chosen', function () { setTimeout(function () { onTourLanguageMaybeChanged(false); }, 0); });
    window.addEventListener('qg:language-changed', function () { setTimeout(function () { onTourLanguageMaybeChanged(false); }, 0); });
    document.addEventListener('click', function () {
      setTimeout(function () { onTourLanguageMaybeChanged(false); }, 0);
      setTimeout(function () { onTourLanguageMaybeChanged(false); }, 260);
    }, true);
    window.addEventListener('storage', function (e) { if (!e || e.key === 'qg_lang') setTimeout(function () { onTourLanguageMaybeChanged(false); }, 0); });
    try {
      if (window.MutationObserver) {
        var mo = new MutationObserver(function () { onTourLanguageMaybeChanged(false); });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
      }
    } catch (e) {}
  }

  /* ---- Non-English narration via the browser speech engine ---- */
  var speechToken = 0;
  function speechSupported() {
    try { return !!(window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'); } catch (e) { return false; }
  }
  function stopSpeech() {
    speechToken += 1;
    if (!speechSupported()) return;
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  function pickVoice(tag) {
    var voices = [];
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e) { voices = []; }
    if (!voices.length) return null;
    var want = tag.toLowerCase();
    var base = want.split('-')[0];
    var norm = function (v) { return String(v.lang || '').toLowerCase().replace(/_/g, '-'); };
    var i;
    for (i = 0; i < voices.length; i++) if (norm(voices[i]) === want) return voices[i];
    if (base === 'zh') {
      var trad = want === 'zh-tw' || want === 'zh-hk';
      for (i = 0; i < voices.length; i++) {
        var l = norm(voices[i]);
        if (l.indexOf('zh') !== 0) continue;
        var isTrad = l.indexOf('tw') !== -1 || l.indexOf('hk') !== -1 || l.indexOf('hant') !== -1;
        if (isTrad === trad) return voices[i];
      }
    }
    if (base === 'fil' || base === 'tl') {
      for (i = 0; i < voices.length; i++) { var lf = norm(voices[i]); if (lf.indexOf('fil') === 0 || lf.indexOf('tl') === 0) return voices[i]; }
    }
    for (i = 0; i < voices.length; i++) if (norm(voices[i]).split('-')[0] === base) return voices[i];
    return null;
  }
  function stepSpeechText(s) {
    var parts = [tr(s.title), tr(s.body)];
    if (s.prompt) parts.push(tr(s.prompt));
    return parts.filter(Boolean).join('. ').replace(/\.\s*\./g, '.').replace(/\s+/g, ' ').trim();
  }
  function speakStep() {
    if (!speechSupported()) { setWave(false); return; }
    var s = step();
    if (!s || !state.open || !state.voiceOn) { setWave(false); return; }
    var text = stepSpeechText(s);
    if (!text) { setWave(false); return; }
    var tag = SPEECH_TAGS[tourLang] || tourLang;
    var token = ++speechToken;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    var u;
    try { u = new window.SpeechSynthesisUtterance(text); } catch (e) { setWave(false); return; }
    u.lang = tag;
    var v = pickVoice(tag);
    if (v) { try { u.voice = v; } catch (e) {} }
    u.rate = 1;
    u.pitch = 1;
    u.onstart = function () { if (token === speechToken) setWave(true); };
    u.onend = function () { if (token === speechToken) setWave(false); };
    u.onerror = function () { if (token === speechToken) setWave(false); };
    try {
      window.speechSynthesis.speak(u);
      try { if (window.speechSynthesis.paused) window.speechSynthesis.resume(); } catch (e2) {}
    } catch (e) { setWave(false); }
  }


  var PAGES = {
    index: { file: 'index.html', label: 'Main Gate', badge: 'Main Console' },
    network: { file: 'network.html', label: 'Mission Control', badge: 'Mission Control' },
    angel: { file: 'angel-dao.html', label: 'Angel DAO', badge: 'Angel DAO' }
  };

  function currentPage() {
    var p = (location.pathname || '').toLowerCase();
    if (p.indexOf('network.html') !== -1) return 'network';
    if (p.indexOf('angel-dao.html') !== -1) return 'angel';
    return 'index';
  }

  function $(sel, root) {
    try { return (root || document).querySelector(sel); } catch (e) { return null; }
  }
  function $all(sel, root) {
    try { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); } catch (e) { return []; }
  }
  function visible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var st = window.getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
    var r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  }
  function headingMatch(text) {
    var nodes = $all('h1, h2, h3');
    var want = String(text).toLowerCase();
    for (var i = 0; i < nodes.length; i++) {
      var t = (nodes[i].textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (t.indexOf(want) !== -1) return nodes[i].closest('.step, section, article, .card') || nodes[i];
    }
    return null;
  }
  function firstVisible(selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var el = typeof selectors[i] === 'function' ? selectors[i]() : $(selectors[i]);
      if (el && visible(el)) return el;
      if (el && el.getClientRects && el.getClientRects().length) return el;
    }
    return null;
  }

  function clickTab(id) {
    var btn = document.getElementById(id);
    if (btn && typeof btn.click === 'function') {
      try { btn.click(); } catch (e) {}
    }
  }

  var switchedAwayFromBridge = false;
  function restoreBridge() {
    if (!switchedAwayFromBridge) return;
    clickTab('qgt-tab-bridge');
    switchedAwayFromBridge = false;
  }

  var STEPS = {
    index: [
      {
        id: 'mg-welcome',
        title: 'Welcome aboard',
        body: 'Welcome to Quantum Gate. This is your flight guide for the bridge, the eight worlds, and the pages around them.',
        prompt: 'Look up top — language, live testnet, and Mission Control live here.',
        target: function () {
          return firstVisible([
            '#qg-lang-btn', '#qg-lang-selector', '#qg-language-btn', '.qg-lang-btn',
            '[data-qg-lang]', 'button[aria-label*="anguage"]',
            '.nav-right', 'header.topbar'
          ]);
        }
      },
      {
        id: 'mg-picker',
        title: 'Thirteen tokens, one picker',
        body: 'Open the token picker to switch between all 13 listed tokens, including FUZZY, XMEMES, Barking Puppy, ARMY, PROFIT, SEAL, DROP, and more. Your pick carries across the tabs.',
        prompt: 'Try the Select Token button, or just watch along.',
        target: function () { return firstVisible(['#open-token-modal', '.token-trigger-bar', '#leap-console']); }
      },
      {
        id: 'mg-bridge',
        title: 'Bridge: lock and release',
        body: 'On Bridge, tokens lock in the origin vault and release one-for-one from the destination vault. Nothing is burned. The 0.50% bridge fee feeds each chain\'s liquidity pools.',
        prompt: 'This is the Bridge console.',
        before: function () { clickTab('qgt-tab-bridge'); switchedAwayFromBridge = false; },
        target: function () { return firstVisible(['#qgt-panel-bridge', '#qgt-tabs', '#leap-console .panel-card', '#leap-console']); }
      },
      {
        id: 'mg-buysell',
        title: 'Buy and Sell, blank first',
        body: 'Buy opens blank, with the token or contract address box first. Paste an address and the chain is detected, and a connected wallet can set its chain too. A token you picked on Bridge carries into Buy and Sell. Sell works the same way in reverse.',
        prompt: 'Watch Buy open — Sell follows the same blank-first idea.',
        before: function () { clickTab('qgt-tab-buy'); switchedAwayFromBridge = true; },
        target: function () { return firstVisible(['#qgt-token-address', '#qgt-panel-trade', '#qgt-tab-buy', '#qgt-tabs']); }
      },
      {
        id: 'mg-transfer',
        title: 'Transfer anything on one rail',
        body: 'Transfer sends native coins, listed tokens, or a custom token directly on the chain you choose. When this step ends, the console goes back to Bridge.',
        prompt: 'Transfer is up — same chain, your asset.',
        before: function () { clickTab('qgt-tab-transfer'); switchedAwayFromBridge = true; },
        target: function () { return firstVisible(['#qgt-panel-trade', '#qgt-tab-transfer', '#qgt-tabs']); }
      },
      {
        id: 'mg-planets',
        title: 'Eight worlds, one route',
        body: 'The eight planet cards are XRPL, Solana, Xahau, Stellar, Base, BNB Smart Chain, Hedera, and Midnight. Click any two planets to set your origin and destination.',
        prompt: 'Try clicking two planets to plot a route.',
        before: function () { restoreBridge(); },
        target: function () {
          var grid = document.getElementById('planet-grid') || document.querySelector('.planet-grid, .planets-grid');
          if (grid && grid.querySelectorAll('.planet-card').length) return grid;
          return firstVisible(['#planet-grid', '.planet-grid', '.planets-grid']);
        }
      },
      {
        id: 'mg-continue',
        title: 'Main Gate complete',
        body: 'That is the Main Gate. Continue to Mission Control and the flight guide will pick up right there.',
        prompt: 'Next stop: the orbital map.',
        before: function () { restoreBridge(); },
        continueTo: 'network',
        continueLabel: 'Next: Mission Control →',
        target: function () {
          var grid = document.getElementById('planet-grid') || document.querySelector('.planet-grid, .planets-grid');
          if (grid && grid.querySelectorAll('.planet-card').length) return grid;
          return firstVisible(['#planet-grid', '.planet-grid', '.planets-grid']);
        }
      }
    ],
    network: [
      {
        id: 'mc-selector',
        title: 'Pick a token to inspect',
        body: 'Mission Control can focus on one token. Choose any of the 13 listed tokens, or paste a token address, and the planetary view scopes to that token.',
        prompt: 'Use the token selector or address lookup when it is on the page.',
        target: function () {
          return firstVisible([
            '#mc-token-bar', '#mc-token-trigger', '#mc-addr-input', '#mc-token-pick',
            '#mc-token-select', '#mc-token-picker', '#qg-mc-token',
            '#mc-token-address', '[data-mc-token-picker]', '.mc-token-picker',
            '.mc-header', 'header.topbar'
          ]);
        }
      },
      {
        id: 'mc-orbital',
        title: 'Live orbital map',
        body: 'The center planet is the native hub, and seven spoke worlds orbit it. Tap any planet to inspect its vault status.',
        prompt: 'Tap a planet on the map if you want a closer look.',
        target: function () { return firstVisible(['#qg-orbital-canvas', '#qg-orbital', '#qg-orbital-stage']); }
      },
      {
        id: 'mc-custody',
        title: 'Where the tokens live',
        body: 'The custody matrix and the live testnet ledger show where tokens sit on each chain, and they check that vault backing stays one-for-one.',
        prompt: 'Counts per chain — no price tags, just location.',
        target: function () {
          var body = document.getElementById('mc-registry-tbody');
          if (body) return body.closest('.mc-card-panel, section, div') || body;
          return firstVisible(['.mc-reg-table', '#mc-tx-tbody']);
        }
      },
      {
        id: 'mc-continue',
        title: 'Mission Control complete',
        body: 'You have seen the map and the vault picture. Continue to the Community Angel DAO and the guide will resume there.',
        prompt: 'Next stop: Angel DAO.',
        continueTo: 'angel',
        continueLabel: 'Next: Angel DAO →',
        target: function () {
          var body = document.getElementById('mc-tx-tbody');
          if (body) return body.closest('.mc-card-panel, section') || body;
          return firstVisible(['#qg-orbital']);
        }
      }
    ],
    angel: [
      {
        id: 'ad-raise',
        title: 'Open community angel raise',
        body: 'This page is the Community Angel DAO proposal: an open community raise capped at $1,000,000. The legal structure comes first, before any raise opens.',
        prompt: 'A proposal for community review.',
        target: function () { return headingMatch('Open $1M Community Raise') || headingMatch('Community Angel DAO') || $('h1'); }
      },
      {
        id: 'ad-fees',
        title: 'Bridge fees and voting',
        body: '0.25% of bridge fees is redistributed pro-rata to contributors. Contributors also receive DAO governance voting rights.',
        prompt: 'Pro-rata share, plus a vote.',
        target: function () { return headingMatch('0.25% Bridge Fee Redistribution') || headingMatch('Decentralized DAO Governance'); }
      },
      {
        id: 'ad-wallet',
        title: 'Registered wallet',
        body: 'Each contributor registers a wallet to receive funds, so payouts go to the wallet they chose.',
        prompt: 'Registered wallet to receive funds.',
        target: function () { return headingMatch('Registered Wallet to Receive Funds'); }
      },
      {
        id: 'ad-finish',
        title: 'Flight Certified — Ready to Leap!',
        body: 'You made it through the Main Gate, Mission Control, and the Angel DAO. Head back to Quantum Gate, or replay the tour anytime.',
        prompt: 'Flight certified.',
        finish: true,
        target: function () { return null; }
      }
    ]
  };

  var state = {
    open: false,
    page: currentPage(),
    index: 0,
    mode: 'page',
    voiceOn: true
  };

  var root, card, spot, dim, launch, audio;
  var placeTimer = 0;

  function readSession() {
    try { return JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (e) { return null; }
  }
  function writeSession(obj) {
    try {
      if (!obj) sessionStorage.removeItem(STORE);
      else sessionStorage.setItem(STORE, JSON.stringify(obj));
    } catch (e) {}
  }
  function voicePref() {
    try {
      var v = localStorage.getItem(VOICE_KEY);
      if (v === 'off') return false;
    } catch (e) {}
    return true;
  }
  function setVoicePref(on) {
    state.voiceOn = !!on;
    try { localStorage.setItem(VOICE_KEY, on ? 'on' : 'off'); } catch (e) {}
  }

  function languageGateOpen() {
    var sels = [
      '#qg-lang-modal', '#qg-language-modal', '#language-modal', '#qg-lang-gate', '#qgLangGate', '.qg-lang-gate',
      '[data-qg-lang-modal]', '.qg-lang-modal', '#qg-lang-overlay'
    ];
    for (var i = 0; i < sels.length; i++) {
      var el = $(sels[i]);
      if (!el) continue;
      if (el.hidden) continue;
      if (el.getAttribute('aria-hidden') === 'true') continue;
      var st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      if (visible(el) || el.classList.contains('open') || el.classList.contains('show')) return true;
    }
    var dialogs = $all('[role="dialog"], dialog[open], .qg-modal-backdrop.open');
    for (var j = 0; j < dialogs.length; j++) {
      var d = dialogs[j];
      if (!visible(d) && !d.open) continue;
      var txt = (d.textContent || '').toLowerCase();
      var idc = ((d.id || '') + ' ' + (d.className || '')).toLowerCase();
      if (idc.indexOf('lang') !== -1 || txt.indexOf('choose your language') !== -1 || txt.indexOf('select a language') !== -1 || txt.indexOf('select your language') !== -1) return true;
    }
    return false;
  }

  function steps() { return STEPS[state.page] || []; }
  function step() { return steps()[state.index] || null; }

  function stopAudio() {
    stopSpeech();
    if (!audio) { setWave(false); return; }
    try { audio.pause(); audio.currentTime = 0; } catch (e) {}
    setWave(false);
  }
  function setWave(on) {
    var wave = card && card.querySelector('.qg-tour-wave');
    if (wave) wave.classList.toggle('on', !!on);
  }
  function playStepAudio() {
    if (!state.open || !state.voiceOn) { setWave(false); return; }
    var s = step();
    if (!s) return;
    tourLang = detectTourLang();
    if (tourLang !== 'en') {
      // Never play the English recordings for another language.
      if (audio) { try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (e) {} }
      speakStep();
      return;
    }
    stopSpeech();
    if (!audio) { setWave(false); return; }
    var src = AUDIO_BASE + 'step-' + s.id + '.mp3';
    try {
      audio.pause();
      audio.src = src;
      var p = audio.play();
      if (p && p.then) {
        p.then(function () { setWave(true); }).catch(function () { setWave(false); });
      } else setWave(true);
    } catch (e) { setWave(false); }
  }

  function saveProgress(extra) {
    var payload = {
      active: state.open,
      page: state.page,
      index: state.index,
      mode: state.mode
    };
    if (extra) {
      for (var k in extra) payload[k] = extra[k];
    }
    writeSession(payload);
  }

  function ensureDom() {
    if (root) return;
    launch = document.createElement('button');
    launch.type = 'button';
    launch.id = 'qg-tour-launch';
    launch.setAttribute('aria-label', th('Take the tour'));
    launch.innerHTML = '<span class="qg-tour-launch-dot" aria-hidden="true"></span><span>' + th('Tour') + '</span>';
    launch.addEventListener('click', function () { openPicker(); });
    document.body.appendChild(launch);

    root = document.createElement('div');
    root.id = 'qg-tour-root';
    root.hidden = true;
    root.innerHTML =
      '<div id="qg-tour-dim"></div>' +
      '<div id="qg-tour-spot" hidden></div>' +
      '<div id="qg-tour-card" role="dialog" aria-modal="false" aria-labelledby="qg-tour-title"></div>';
    document.body.appendChild(root);
    card = root.querySelector('#qg-tour-card');
    spot = root.querySelector('#qg-tour-spot');
    dim = root.querySelector('#qg-tour-dim');

    audio = document.createElement('audio');
    audio.id = 'qg-tour-audio';
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.addEventListener('ended', function () { setWave(false); });
    audio.addEventListener('pause', function () { if (audio.ended || audio.paused) setWave(false); });
    audio.addEventListener('play', function () { setWave(true); });
    root.appendChild(audio);

    window.addEventListener('resize', schedulePlace);
    window.addEventListener('scroll', schedulePlace, true);
    document.addEventListener('keydown', onKey);
  }

  function onKey(e) {
    if (!state.open) return;
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
    if (e.key === 'Escape') { e.preventDefault(); closeTour(true); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  }

  function schedulePlace() {
    if (!state.open) return;
    if (placeTimer) cancelAnimationFrame(placeTimer);
    placeTimer = requestAnimationFrame(place);
  }

  function overlapArea(a, b) {
    var x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (x <= 0 || y <= 0) return 0;
    return x * y;
  }

  function clamp(n, min, max) {
    if (max < min) return min;
    return Math.min(max, Math.max(min, n));
  }

  function spotlightRect(target, pad) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var r = target.getBoundingClientRect();
    var top = Math.max(8, r.top - pad);
    var left = Math.max(8, r.left - pad);
    var right = Math.min(vw - 8, r.right + pad);
    var bottom = Math.min(vh - 8, r.bottom + pad);
    return { top: top, left: left, right: right, bottom: bottom, width: right - left, height: bottom - top };
  }

  function applySpot(sr) {
    if (!sr || sr.width <= 12 || sr.height <= 12) {
      spot.hidden = true;
      if (dim) dim.style.opacity = '1';
      return null;
    }
    spot.hidden = false;
    spot.style.top = sr.top + 'px';
    spot.style.left = sr.left + 'px';
    spot.style.width = sr.width + 'px';
    spot.style.height = sr.height + 'px';
    if (dim) dim.style.opacity = '0';
    return sr;
  }

  function cardBox(left, top, cw, ch) {
    return { left: left, top: top, right: left + cw, bottom: top + ch, width: cw, height: ch };
  }

  function fitsViewport(box, vw, vh) {
    return box.left >= 8 && box.top >= 8 && box.right <= vw - 8 && box.bottom <= vh - 8;
  }

  function choosePlacement(sr, cw, ch, vw, vh) {
    var gap = 18;
    var candidates = [];
    if (sr.right + gap + cw <= vw - 8) {
      candidates.push({
        name: 'right',
        left: sr.right + gap,
        top: clamp(sr.top, 8, vh - ch - 8)
      });
    }
    if (sr.left - gap - cw >= 8) {
      candidates.push({
        name: 'left',
        left: sr.left - gap - cw,
        top: clamp(sr.top, 8, vh - ch - 8)
      });
    }
    if (sr.bottom + gap + ch <= vh - 8) {
      candidates.push({
        name: 'below',
        left: clamp(sr.left + sr.width / 2 - cw / 2, 8, vw - cw - 8),
        top: sr.bottom + gap
      });
    }
    if (sr.top - gap - ch >= 8) {
      candidates.push({
        name: 'above',
        left: clamp(sr.left + sr.width / 2 - cw / 2, 8, vw - cw - 8),
        top: sr.top - gap - ch
      });
    }
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var box = cardBox(c.left, c.top, cw, ch);
      if (fitsViewport(box, vw, vh) && overlapArea(box, sr) === 0) return { name: c.name, box: box };
    }
    return null;
  }

  function dockOpposite(sr, cw, ch, vw, vh) {
    var gap = 12;
    var bottomTop = vh - ch - 8;
    var topTop = 8;
    var left = clamp((vw - cw) / 2, 8, vw - cw - 8);
    var bottomBox = cardBox(left, bottomTop, cw, ch);
    var topBox = cardBox(left, topTop, cw, ch);
    var targetMid = (sr.top + sr.bottom) / 2;
    var preferBottom = targetMid < vh * 0.55;
    var order = preferBottom ? [bottomBox, topBox] : [topBox, bottomBox];
    for (var i = 0; i < order.length; i++) {
      if (fitsViewport(order[i], vw, vh) && overlapArea(order[i], sr) === 0) return order[i];
    }
    return preferBottom ? bottomBox : topBox;
  }

  function clipSpotAwayFromCard(sr, box) {
    if (!sr || overlapArea(sr, box) === 0) return sr;
    var gap = 10;
    var clipped = { top: sr.top, left: sr.left, right: sr.right, bottom: sr.bottom };
    var cardMid = (box.top + box.bottom) / 2;
    var spotMid = (sr.top + sr.bottom) / 2;
    if (cardMid >= spotMid) clipped.bottom = Math.min(clipped.bottom, box.top - gap);
    else clipped.top = Math.max(clipped.top, box.bottom + gap);
    clipped.width = clipped.right - clipped.left;
    clipped.height = clipped.bottom - clipped.top;
    if (clipped.height < 8) return sr;
    return clipped;
  }

  function visibleSpotOf(target) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var pad = 14;
    var r = target.getBoundingClientRect();
    var top = Math.max(8, r.top - pad);
    var left = Math.max(8, r.left - pad);
    var right = Math.min(vw - 8, r.right + pad);
    var bottom = Math.min(vh - 8, r.bottom + pad);
    return { top: top, left: left, right: right, bottom: bottom, width: right - left, height: bottom - top };
  }

  function keepSpotOnTarget(sr, box, target) {
    if (!sr || !box || overlapArea(sr, box) === 0) return sr;
    var base = target ? visibleSpotOf(target) : sr;
    var gap = 10;
    var clipped = { top: base.top, left: base.left, right: base.right, bottom: base.bottom };
    var cardMid = (box.top + box.bottom) / 2;
    var spotMid = (base.top + base.bottom) / 2;
    if (cardMid >= spotMid) clipped.bottom = Math.min(clipped.bottom, box.top - gap);
    else clipped.top = Math.max(clipped.top, box.bottom + gap);
    clipped.top = Math.max(clipped.top, base.top);
    clipped.bottom = Math.min(clipped.bottom, base.bottom);
    clipped.width = clipped.right - clipped.left;
    clipped.height = clipped.bottom - clipped.top;
    if (clipped.height < 24) return base;
    return clipped;
  }

  function place() {
    if (!state.open || !card) return;
    var s = step();
    var target = null;
    if (s && typeof s.target === 'function') {
      try { target = s.target(); } catch (e) { target = null; }
    }
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var cw = card.offsetWidth || 360;
    var ch = card.offsetHeight || 220;
    var head = stickyHeaderOffset();
    var chosen = null;
    var sr = null;
    if (!target || !target.getBoundingClientRect) {
      applySpot(null);
      chosen = cardBox(Math.max(8, (vw - cw) / 2), Math.max(72, (vh - ch) / 2), cw, ch);
    } else {
      sr = visibleSpotOf(target);
      applySpot(sr);
      var mode = layoutMode(target);
      var pick = choosePlacement(sr, cw, ch, vw, vh);
      if (mode === 'side' && pick && (pick.name === 'right' || pick.name === 'left')) {
        chosen = pick.box;
      } else if (pick && mode !== 'cardTop' && mode !== 'cardBottom') {
        chosen = pick.box;
      } else if (mode === 'cardTop') {
        chosen = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), head, cw, ch);
      } else if (mode === 'cardBottom') {
        chosen = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), Math.max(8, vh - ch - 8), cw, ch);
      } else if (pick) {
        chosen = pick.box;
      } else {
        chosen = dockOpposite(sr, cw, ch, vw, vh);
      }
      if (chosen && overlapArea(chosen, sr) > 0) {
        var alt = null;
        if (pick && overlapArea(pick.box, sr) === 0) alt = pick.box;
        if (!alt) {
          var topBox = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), head, cw, ch);
          var botBox = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), Math.max(8, vh - ch - 8), cw, ch);
          if (overlapArea(topBox, sr) === 0) alt = topBox;
          else if (overlapArea(botBox, sr) === 0) alt = botBox;
        }
        if (alt) chosen = alt;
        else {
          sr = keepSpotOnTarget(sr, chosen, target);
          applySpot(sr);
        }
      }
    }
    card.style.top = Math.round(chosen.top) + 'px';
    card.style.left = Math.round(chosen.left) + 'px';
    card.style.right = 'auto';
    card.style.bottom = 'auto';
    if (target && sr && !spot.hidden) {
      var placed = card.getBoundingClientRect();
      var live = visibleSpotOf(target);
      if (overlapArea(placed, live) > 0) {
        var moved = null;
        var topBox2 = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), head, cw, ch);
        var botBox2 = cardBox(clamp((vw - cw) / 2, 8, vw - cw - 8), Math.max(8, vh - ch - 8), cw, ch);
        if (overlapArea(placed, topBox2) > 1 && overlapArea(botBox2, live) === 0) moved = botBox2;
        else if (overlapArea(topBox2, live) === 0) moved = topBox2;
        else if (overlapArea(botBox2, live) === 0) moved = botBox2;
        if (moved) {
          card.style.top = Math.round(moved.top) + 'px';
          card.style.left = Math.round(moved.left) + 'px';
          placed = card.getBoundingClientRect();
        }
        if (overlapArea(placed, live) > 0) applySpot(keepSpotOnTarget(live, placed, target));
        else applySpot(live);
      } else {
        applySpot(live);
      }
    }
  }

  function stickyHeaderOffset() {
    var off = 8;
    var nodes = document.querySelectorAll('header, .topbar, .site-header');
    for (var i = 0; i < nodes.length; i++) {
      var st = window.getComputedStyle(nodes[i]);
      if (st.position !== 'fixed' && st.position !== 'sticky') continue;
      var r = nodes[i].getBoundingClientRect();
      if (r.height > 0 && r.top <= 4) off = Math.max(off, Math.ceil(r.bottom) + 8);
    }
    return off;
  }

  function maxScrollY() {
    var h = Math.max(document.documentElement.scrollHeight || 0, document.body ? document.body.scrollHeight : 0);
    return Math.max(0, h - window.innerHeight);
  }

  function scrollWindowTo(y) {
    var top = Math.max(0, Math.min(maxScrollY(), y));
    try { window.scrollTo({ top: top, left: window.scrollX || 0, behavior: 'auto' }); }
    catch (e) { window.scrollTo(0, top); }
  }

  function syncCompact(target) {
    if (!card) return;
    var tall = false;
    if (target && target.getBoundingClientRect) {
      var r = target.getBoundingClientRect();
      tall = r.height > window.innerHeight * 0.55;
    }
    card.classList.toggle('qg-tour-compact', !!tall);
  }

  function layoutMode(target) {
    syncCompact(target);
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var cw = card.offsetWidth || 360;
    var ch = card.offsetHeight || 220;
    var gap = 18;
    var head = stickyHeaderOffset();
    var r = target.getBoundingClientRect();
    var side = (r.right + gap + cw <= vw - 8) || (r.left - gap - cw >= 8);
    if (side && r.height <= vh - head - 16) return 'side';
    if (r.height + ch + gap + head + 16 <= vh) return 'stack';
    var roomBelowCardTop = (vh - 8) - (head + ch + gap);
    var roomAboveCardBottom = (vh - ch - 8 - gap) - head;
    if (roomBelowCardTop >= roomAboveCardBottom) return 'cardTop';
    return 'cardBottom';
  }

  function scrollTargetIntoView(target) {
    if (!target || !target.getBoundingClientRect) return;
    var r = target.getBoundingClientRect();
    var docTop = r.top + (window.scrollY || window.pageYOffset || 0);
    var vh = window.innerHeight;
    var ch = card.offsetHeight || 220;
    var gap = 18;
    var head = stickyHeaderOffset();
    var mode = layoutMode(target);
    var desiredViewportTop;
    if (mode === 'side') {
      var free = vh - head;
      desiredViewportTop = head + Math.max(8, (free - r.height) / 2);
      if (r.height > free - 16) desiredViewportTop = head + 8;
    } else if (mode === 'stack') {
      desiredViewportTop = head + 8;
    } else if (mode === 'cardTop') {
      desiredViewportTop = head + ch + gap;
    } else {
      desiredViewportTop = head + 8;
    }
    scrollWindowTo(docTop - desiredViewportTop);
  }

  var planetZoomSaved = null;
  function restorePlanetGrid() {
    var grid = document.getElementById('planet-grid');
    if (!grid || planetZoomSaved === null) return;
    grid.style.zoom = planetZoomSaved;
    planetZoomSaved = null;
  }
  function fitPlanetGrid(target) {
    var s = step();
    var grid = document.getElementById('planet-grid');
    if (!grid || !s || (s.id !== 'mg-planets' && s.id !== 'mg-continue') || window.innerWidth < 900) {
      restorePlanetGrid();
      return;
    }
    if (planetZoomSaved === null) planetZoomSaved = grid.style.zoom || '';
    grid.style.zoom = planetZoomSaved;
    var cardBottom = card.getBoundingClientRect().bottom || 320;
    var avail = window.innerHeight - cardBottom - 32;
    var h = grid.getBoundingClientRect().height;
    if (h > avail && avail > 180) {
      var scale = Math.max(0.52, Math.min(1, avail / h));
      grid.style.zoom = String(scale);
    }
  }

  function scrollToTarget(done) {
    var s = step();
    var target = null;
    if (s && typeof s.target === 'function') {
      try { target = s.target(); } catch (e) { target = null; }
    }
    syncCompact(target);
    scrollTargetIntoView(target);
    place();
    fitPlanetGrid(target);
    scrollTargetIntoView(target);
    place();
    var settle = function () {
      var again = null;
      if (s && typeof s.target === 'function') {
        try { again = s.target(); } catch (e) { again = null; }
      }
      scrollTargetIntoView(again || target);
      place();
      if (done) done();
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () { requestAnimationFrame(settle); });
    }
    setTimeout(settle, 350);
  }

  function pickerHtml(collapsed) {
    var buttons = '<button type="button" data-tour-jump="here">' + th('This page') + '</button>' +
      '<button type="button" data-tour-jump="index">' + th('Main Gate') + '</button>' +
      '<button type="button" data-tour-jump="network">' + th('Mission Control') + '</button>' +
      '<button type="button" data-tour-jump="angel">' + th('Angel DAO') + '</button>' +
      '<button type="button" data-tour-jump="full">' + th('Full 3-page tour') + '</button>';
    if (collapsed) {
      return '<details class="qg-tour-pages"><summary>' + th('Pages') + '</summary><div class="qg-tour-picker" aria-label="' + th('Choose a tour') + '">' + buttons + '</div></details>';
    }
    return '<div class="qg-tour-picker" aria-label="' + th('Choose a tour') + '">' + buttons + '</div>';
  }

  function render() {
    var list = steps();
    var s = step();
    if (!s) return;
    var offset = state.page === 'network' ? 7 : state.page === 'angel' ? 11 : 0;
    var n = offset + state.index + 1;
    var total = 15;
    var pageMeta = PAGES[state.page];
    var pct = Math.round((n / total) * 100);
    var isLast = state.index === total - 1;
    tourLang = detectTourLang();
    tourView = 'step';
    applyTourDir();
    var primary = 'Next →';
    if (s.continueTo) primary = s.continueLabel;
    else if (s.finish) primary = 'Finish Tour';
    else if (isLast) primary = 'Finish Tour';

    var body = '';
    if (s.finish) {
      body = '<div class="qg-tour-celebrate"><div class="qg-tour-burst" aria-hidden="true">✦ ✧ ✦</div>' +
        '<h2 id="qg-tour-title">' + th(s.title) + '</h2><p>' + th(s.body) + '</p></div>';
    } else {
      body = '<h2 id="qg-tour-title">' + th(s.title) + '</h2><p>' + th(s.body) + '</p>';
    }
    if (s.prompt) body += '<div class="qg-tour-prompt">' + th(s.prompt) + '</div>';

    var actions = '';
    if (s.finish) {
      actions = '<button type="button" class="qg-tour-btn" data-tour-replay>' + th('Replay Tour') + '</button>' +
        '<button type="button" class="qg-tour-btn" data-tour-home>' + th('Back to Quantum Gate') + '</button>' +
        '<button type="button" class="qg-tour-btn primary" data-tour-finish>' + th('Finish Tour') + '</button>';
    } else {
      actions = '<button type="button" class="qg-tour-btn primary" data-tour-next>' + th(primary) + '</button>';
    }

    card.innerHTML =
      '<div class="qg-tour-kicker">' +
        '<div class="qg-tour-badge">' + escHtml(stepBadgeText(n, total)) + ' · ' + th(pageMeta.badge) + '</div>' +
        '<div class="qg-tour-voicebar">' +
          '<span class="qg-tour-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-voice aria-pressed="' + (state.voiceOn ? 'true' : 'false') + '">' + (state.voiceOn ? th('Voice On') : th('Muted')) + '</button>' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-replay-voice aria-label="' + th('Replay narration') + '">' + th('Replay') + '</button>' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-close aria-label="' + th('Close tour') + '">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="qg-tour-progress" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
      pickerHtml(true) +
      body +
      '<div class="qg-tour-nav">' +
        '<button type="button" class="qg-tour-btn" data-tour-back' + (state.index === 0 ? ' disabled' : '') + '>' + th('← Back') + '</button>' +
        '<div class="qg-tour-actions">' + actions + '</div>' +
      '</div>' +
      '<div class="qg-tour-hint">' + th('Arrow keys move the guide. Esc closes it.') + '</div>';

    bindCard();
  }

  function bindCard() {
    var nextBtn = card.querySelector('[data-tour-next]');
    if (nextBtn) nextBtn.addEventListener('click', next);
    var backBtn = card.querySelector('[data-tour-back]');
    if (backBtn) backBtn.addEventListener('click', back);
    var closeBtn = card.querySelector('[data-tour-close]');
    if (closeBtn) closeBtn.addEventListener('click', function () { closeTour(true); });
    var voiceBtn = card.querySelector('[data-tour-voice]');
    if (voiceBtn) voiceBtn.addEventListener('click', function () {
      setVoicePref(!state.voiceOn);
      if (!state.voiceOn) stopAudio();
      else playStepAudio();
      render();
      place();
      if (state.voiceOn) playStepAudio();
    });
    var replayVoice = card.querySelector('[data-tour-replay-voice]');
    if (replayVoice) replayVoice.addEventListener('click', function () { playStepAudio(); });
    var replay = card.querySelector('[data-tour-replay]');
    if (replay) replay.addEventListener('click', function () {
      state.mode = 'full';
      goPage('index', 0, 'full', true);
    });
    var finishBtn = card.querySelector('[data-tour-finish]');
    if (finishBtn) finishBtn.addEventListener('click', function () { closeTour(true); });
    var home = card.querySelector('[data-tour-home]');
    if (home) home.addEventListener('click', function () {
      stopAudio();
      writeSession(null);
      restoreBridge();
      if (currentPage() === 'index') closeTour(false);
      else location.href = './index.html';
    });
    $all('[data-tour-jump]', card).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var jump = btn.getAttribute('data-tour-jump');
        if (jump === 'here') {
          state.mode = 'page';
          state.index = 0;
          showStep(true);
          return;
        }
        if (jump === 'full') {
          state.mode = 'full';
          goPage('index', 0, 'full', true);
          return;
        }
        state.mode = 'page';
        goPage(jump, 0, 'page', true);
      });
    });
  }

  function showStep(play) {
    var s = step();
    if (!s) return;
    if (typeof s.before === 'function') {
      try { s.before(); } catch (e) {}
    }
    render();
    saveProgress();
    setTimeout(function () {
      scrollToTarget();
      if (play) playStepAudio();
    }, 60);
  }

  function openAt(page, index, mode, play) {
    ensureDom();
    state.page = page;
    state.index = index || 0;
    state.mode = mode || 'page';
    state.open = true;
    root.hidden = false;
    if (launch) launch.hidden = true;
    hideWelcomePrompt();
    showStep(!!play);
  }

  function renderPicker() {
    tourLang = detectTourLang();
    tourView = 'picker';
    applyTourDir();
    var pageMeta = PAGES[state.page] || PAGES[currentPage()];
    card.innerHTML =
      '<div class="qg-tour-kicker">' +
        '<div class="qg-tour-badge">' + th('Flight Guide') + ' · ' + th(pageMeta.label) + '</div>' +
        '<div class="qg-tour-voicebar">' +
          '<button type="button" class="qg-tour-iconbtn" data-tour-close aria-label="' + th('Close tour') + '">✕</button>' +
        '</div>' +
      '</div>' +
      '<h2 id="qg-tour-title">' + th('Take the tour') + '</h2>' +
      '<p>' + th('A short guided spin with a voice briefing. Start on this page, jump to another, or fly the full three-page tour.') + '</p>' +
      pickerHtml() +
      '<div class="qg-tour-nav"><span></span><button type="button" class="qg-tour-btn primary" data-tour-start>' + th('Start Tour') + '</button></div>' +
      '<div class="qg-tour-hint">' + th('Voice starts when you press Start Tour.') + '</div>';
    var closeBtn = card.querySelector('[data-tour-close]');
    if (closeBtn) closeBtn.addEventListener('click', function () { closeTour(true); });
    var start = card.querySelector('[data-tour-start]');
    if (start) start.addEventListener('click', function () {
      openAt(currentPage(), 0, 'page', true);
    });
    $all('[data-tour-jump]', card).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var jump = btn.getAttribute('data-tour-jump');
        if (jump === 'full') { goPage('index', 0, 'full', true); return; }
        if (jump === 'here') { openAt(currentPage(), 0, 'page', true); return; }
        goPage(jump, 0, 'page', true);
      });
    });
  }

  function openPicker() {
    ensureDom();
    state.page = currentPage();
    state.index = 0;
    state.mode = 'page';
    state.open = true;
    root.hidden = false;
    if (launch) launch.hidden = true;
    hideWelcomePrompt();
    renderPicker();
    spot.hidden = true;
    if (dim) dim.style.opacity = '1';
    place();
  }

  function goPage(page, index, mode, play) {
    var here = currentPage();
    if (page === here) {
      openAt(page, index, mode, play);
      return;
    }
    stopAudio();
    writeSession({ active: true, page: page, index: index || 0, mode: mode || 'page', resume: true, play: !!play });
    location.href = './' + PAGES[page].file + '?tour=1';
  }

  function next() {
    var list = steps();
    var s = step();
    if (!s) return;
    if (s.continueTo) {
      if (state.page === 'index') restoreBridge();
      goPage(s.continueTo, 0, 'full', true);
      return;
    }
    if (s.finish || state.index >= list.length - 1) {
      closeTour(true);
      return;
    }
    if (s.id === 'mg-transfer') restoreBridge();
    state.index += 1;
    showStep(true);
  }

  function back() {
    if (state.index <= 0) return;
    state.index -= 1;
    showStep(true);
  }

  function closeTour(restore) {
    restorePlanetGrid();
    stopAudio();
    state.open = false;
    if (root) root.hidden = true;
    if (launch) launch.hidden = false;
    if (restore) restoreBridge();
    writeSession(null);
  }

  function maybePulse() {
    if (!launch || languageGateOpen()) return;
    var done = false;
    try { done = localStorage.getItem(PULSE_KEY) === '1'; } catch (e) {}
    if (done) return;
    launch.classList.add('qg-tour-pulse');
    try { localStorage.setItem(PULSE_KEY, '1'); } catch (e) {}
    setTimeout(function () { if (launch) launch.classList.remove('qg-tour-pulse'); }, 5200);
  }

  function tourQuery() {
    try { return new URLSearchParams(location.search).get('tour') === '1'; } catch (e) { return false; }
  }

  function langStored() {
    try { return !!localStorage.getItem('qg_lang'); } catch (e) { return false; }
  }

  function promptSeen() {
    try { return localStorage.getItem('qg_tour_prompt_seen') === '1'; } catch (e) { return false; }
  }

  function markPromptSeen() {
    try { localStorage.setItem('qg_tour_prompt_seen', '1'); } catch (e) {}
  }

  function languageGatePresent() {
    return !!document.querySelector('#qg-lang-modal, #qg-language-modal, #language-modal, #qg-lang-gate, #qgLangGate, .qg-lang-gate, [data-qg-lang-modal], .qg-lang-modal, #qg-lang-overlay, script[src*="i18n.js"]');
  }

  function hideWelcomePrompt() {
    var el = document.getElementById('qg-tour-welcome');
    if (el) el.hidden = true;
  }

  function showWelcomePrompt() {
    if (state.open || tourQuery() || promptSeen()) return;
    if (languageGateOpen()) return;
    ensureDom();
    var el = document.getElementById('qg-tour-welcome');
    if (!el) {
      el = document.createElement('div');
      el.id = 'qg-tour-welcome';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'qg-tour-welcome-title');
      el.innerHTML =
        '<div class="qg-tour-welcome-card">' +
          '<div class="qg-tour-badge">Flight Guide</div>' +
          '<h2 id="qg-tour-welcome-title">Want a quick tour?</h2>' +
          '<p>Take a short guided spin around Quantum Gate, with a voice briefing for every stop.</p>' +
          '<div class="qg-tour-welcome-actions">' +
            '<button type="button" class="qg-tour-welcome-go" data-welcome-tour>Take the Tour</button>' +
            '<button type="button" class="qg-tour-welcome-skip" data-welcome-skip>Skip</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(el);
      tourLang = detectTourLang();
      translateWelcome();
      el.querySelector('[data-welcome-tour]').addEventListener('click', function () {
        markPromptSeen();
        hideWelcomePrompt();
        state.mode = 'full';
        goPage('index', 0, 'full', true);
      });
      el.querySelector('[data-welcome-skip]').addEventListener('click', function () {
        markPromptSeen();
        hideWelcomePrompt();
      });
    }
    el.hidden = false;
  }

  function maybeWelcomePrompt() {
    if (state.open || tourQuery() || promptSeen()) return;
    if (languageGateOpen()) return;
    if (!langStored() && languageGatePresent()) return;
    showWelcomePrompt();
  }

  function boot() {
    ensureDom();
    state.voiceOn = voicePref();
    startLangWatch();
    translateLaunch();
    applyTourDir();
    if (speechSupported()) { try { window.speechSynthesis.getVoices(); } catch (e) {} }
    window.addEventListener('qg:language-chosen', function () {
      setTimeout(maybeWelcomePrompt, 60);
    });
    var saved = readSession();
    var here = currentPage();
    if ((!saved || !saved.active) && tourQuery()) {
      saved = { active: true, resume: true, page: here, index: 0, mode: 'full' };
    }
    if (saved && saved.active && saved.resume && saved.page === here) {
      var startIndex = Number(saved.index) || 0;
      var mode = saved.mode || 'full';
      writeSession({ active: true, page: here, index: startIndex, mode: mode });
      var tries = 0;
      (function waitGate() {
        if (languageGateOpen() && tries < 600) {
          tries += 1;
          setTimeout(waitGate, 250);
          return;
        }
        openAt(here, startIndex, mode, true);
        const unlock=()=>{ if(state.open && state.voiceOn && ((audio && audio.paused && tourLang === 'en') || (tourLang !== 'en' && speechSupported() && !window.speechSynthesis.speaking))) playStepAudio(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
        window.addEventListener('pointerdown', unlock, {once:true});
        window.addEventListener('keydown', unlock, {once:true});
      })();
    } else {
      var pulseTries = 0;
      (function waitPulse() {
        if ((languageGateOpen() || (!langStored() && languageGatePresent())) && pulseTries < 600) {
          pulseTries += 1;
          setTimeout(waitPulse, 300);
          return;
        }
        maybePulse();
        maybeWelcomePrompt();
      })();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
