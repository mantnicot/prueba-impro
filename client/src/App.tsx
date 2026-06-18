import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { CreateProfilePage } from './pages/CreateProfilePage';
import { ReadNfcPage } from './pages/ReadNfcPage';
import { NfcTestPage } from './pages/NfcTestPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/crear" element={<CreateProfilePage />} />
          <Route path="/leer" element={<ReadNfcPage />} />
          <Route path="/probar-nfc" element={<NfcTestPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
